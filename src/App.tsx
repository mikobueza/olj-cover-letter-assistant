import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Menu, X } from 'lucide-react';
import { AISettingsView } from './components/AISettingsView';
import { ApplicationHistoryView } from './components/ApplicationHistoryView';
import { CandidateProfileView } from './components/CandidateProfileView';
import { CoverLetterEditorView } from './components/CoverLetterEditorView';
import { DashboardView } from './components/DashboardView';
import { JobAnalysisView } from './components/JobAnalysisView';
import { NewApplicationView } from './components/NewApplicationView';
import { Sidebar } from './components/Sidebar';
import { DEFAULT_CANDIDATE_PROFILE } from './data/defaultProfile';
import type { SampleJobPosting } from './data/sampleJobs';
import {
  analyzeJobPosting,
  evaluateCoverLetter,
  fetchHealth,
  generateCoverLetter,
  getApplicationStrategy,
  matchCandidateToJob,
  reviseCoverLetter,
} from './services/api';
import {
  DEFAULT_AI_SETTINGS,
  deleteApplication,
  exportWorkspaceBundle,
  getApplicationById,
  getCandidateProfile,
  importWorkspaceBundle,
  listApplications,
  loadAISettings,
  migrateApplicationRecord,
  saveAISettings,
  saveApplication,
  saveCandidateProfile,
} from './storage/db';
import type {
  JobAnalysis,
  AiOperationType,
  AISettings,
  ApplicationRecord,
  ApplicationStatus,
  AppSection,
  CandidateProfile,
  CoverLetterAlternativeKey,
  CoverLetterLength,
  CoverLetterSnapshot,
  CoverLetterTone,
  HealthStatus,
  SaveStatus,
} from './types';
import {
  applyProfileChangeAndInvalidate,
  mergeAiResultSafely,
  validateAiCommit,
} from './utils/appStateSync';
import {
  buildProvenanceFromSnapshot,
  createOperationSnapshot,
} from './utils/fingerprint';
import { downloadJsonFile } from './utils/export';

function createEmptyApplication(settings: AISettings): ApplicationRecord {
  const now = new Date().toISOString();
  return migrateApplicationRecord({
    id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    version: 1,
    jobTitle: '',
    companyName: '',
    jobPostingUrl: '',
    additionalInstructions: '',
    jobPosting: '',
    jobAnalysis: null,
    candidateMatch: null,
    generatedCoverLetter: '',
    finalCoverLetter: '',
    activeAlternative: 'versionA',
    manuallyEditedAlternatives: {},
    instructionCompliance: [],
    coverLetterSnapshots: [],
    coverLetterOptions: {
      length: settings.defaultLength,
      tone: settings.defaultTone,
    },
    revisionHistory: [],
    evaluation: null,
    strategy: null,
    status: 'Draft',
    createdAt: now,
    updatedAt: now,
  });
}

export function App() {
  const [section, setSection] = useState<AppSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [profile, setProfile] = useState<CandidateProfile>(
    DEFAULT_CANDIDATE_PROFILE
  );
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [settings, setSettings] = useState<AISettings>(() => loadAISettings());
  const [activeApp, setActiveApp] = useState<ApplicationRecord>(() =>
    createEmptyApplication(DEFAULT_AI_SETTINGS)
  );
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [staleNotice, setStaleNotice] = useState<{
    message: string;
    operationType: AiOperationType;
  } | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [recoveredDraftNotice, setRecoveredDraftNotice] = useState(false);

  const [loadingAnalyze, setLoadingAnalyze] = useState(false);
  const [loadingGenerate, setLoadingGenerate] = useState(false);
  const [loadingRevise, setLoadingRevise] = useState(false);
  const [loadingEvaluate, setLoadingEvaluate] = useState(false);
  const [loadingStrategy, setLoadingStrategy] = useState(false);

  // Refs for race-condition-safe autosave, deletion cancellation, and async AI merging
  const activeAppRef = useRef<ApplicationRecord>(activeApp);
  activeAppRef.current = activeApp;

  const editSeqRef = useRef(0);
  const autosaveTimerRef = useRef<number | null>(null);
  const pendingAutosaveAppIdRef = useRef<string | null>(null);
  const deletedIdsRef = useRef<Set<string>>(new Set());

  // Per-(applicationId:operationType) generation counters and AbortControllers
  const opGenMapRef = useRef<Map<string, number>>(new Map());
  const inFlightOpsRef = useRef<
    Map<string, { operationId: string; controller: AbortController }>
  >(new Map());
  const cancelledOpIdsRef = useRef<Set<string>>(new Set());

  const opKey = (appId: string, op: AiOperationType) => `${appId}:${op}`;

  const startTrackedOperation = (appId: string, op: AiOperationType) => {
    const key = opKey(appId, op);
    const prev = inFlightOpsRef.current.get(key);
    if (prev) {
      cancelledOpIdsRef.current.add(prev.operationId);
      prev.controller.abort();
    }
    const nextGen = (opGenMapRef.current.get(key) ?? 0) + 1;
    opGenMapRef.current.set(key, nextGen);
    const operationId = `${key}#${nextGen}-${Date.now()}`;
    const controller = new AbortController();
    inFlightOpsRef.current.set(key, { operationId, controller });
    return { key, generation: nextGen, operationId, controller };
  };

  const finishTrackedOperation = (
    key: string,
    operationId: string,
    setLoading: (val: boolean) => void
  ) => {
    const current = inFlightOpsRef.current.get(key);
    if (current?.operationId === operationId) {
      inFlightOpsRef.current.delete(key);
      setLoading(false);
    }
  };

  const abortAppOperations = (appId: string) => {
    for (const [key, entry] of inFlightOpsRef.current.entries()) {
      if (key.startsWith(`${appId}:`)) {
        cancelledOpIdsRef.current.add(entry.operationId);
        entry.controller.abort();
        inFlightOpsRef.current.delete(key);
      }
    }
  };

  const cancelPendingAutosave = useCallback(() => {
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    pendingAutosaveAppIdRef.current = null;
  }, []);

  const refreshHealth = useCallback(async () => {
    try {
      const h = await fetchHealth();
      setHealth(h);
    } catch {
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    refreshHealth();
    (async () => {
      try {
        const [loadedProfile, loadedApps] = await Promise.all([
          getCandidateProfile(),
          listApplications(),
        ]);
        setProfile(loadedProfile);
        setApplications(loadedApps);

        const latestDraft =
          loadedApps.find(
            (a) =>
              a.status === 'Draft' &&
              (a.jobPosting.trim().length > 0 ||
                a.finalCoverLetter.trim().length > 0)
          ) ?? loadedApps[0];

        if (latestDraft) {
          setActiveApp(latestDraft);
          if (latestDraft.status === 'Draft' && latestDraft.jobPosting.trim()) {
            setRecoveredDraftNotice(true);
          }
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Failed to load local IndexedDB storage.'
        );
      }
    })();

    return () => {
      cancelPendingAutosave();
    };
  }, [refreshHealth, cancelPendingAutosave]);

  const persistAppRecord = useCallback(
    async (
      updated: ApplicationRecord,
      expectedSeq?: number
    ): Promise<ApplicationRecord | null> => {
      if (deletedIdsRef.current.has(updated.id)) {
        return null;
      }

      setSaveStatus('saving');
      try {
        const saved = await saveApplication(updated);

        // Re-check deletion after async IndexedDB transaction
        if (deletedIdsRef.current.has(updated.id)) {
          await deleteApplication(updated.id).catch(() => undefined);
          return null;
        }

        // Only update activeApp if we are still viewing this exact application
        // and no newer local edit superseded this save
        if (
          activeAppRef.current.id === saved.id &&
          (expectedSeq === undefined || expectedSeq === editSeqRef.current)
        ) {
          setActiveApp(saved);
        }

        setApplications((prev) => {
          const exists = prev.some((a) => a.id === saved.id);
          const next = exists
            ? prev.map((a) => (a.id === saved.id ? saved : a))
            : [saved, ...prev];
          return next.sort(
            (a, b) =>
              new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          );
        });
        setSaveStatus('saved');
        return saved;
      } catch (err) {
        setSaveStatus('error');
        throw err;
      }
    },
    []
  );

  const scheduleAutosave = useCallback(
    (nextRecord: ApplicationRecord) => {
      if (deletedIdsRef.current.has(nextRecord.id)) return;

      const seq = ++editSeqRef.current;
      setActiveApp(nextRecord);

      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
      }

      const hasContent =
        nextRecord.jobPosting.trim().length > 0 ||
        nextRecord.finalCoverLetter.trim().length > 0 ||
        Boolean(nextRecord.jobAnalysis);

      if (!hasContent) {
        pendingAutosaveAppIdRef.current = null;
        return;
      }

      setSaveStatus('saving');
      pendingAutosaveAppIdRef.current = nextRecord.id;
      autosaveTimerRef.current = window.setTimeout(() => {
        autosaveTimerRef.current = null;
        pendingAutosaveAppIdRef.current = null;
        if (deletedIdsRef.current.has(nextRecord.id)) return;
        void persistAppRecord(nextRecord, seq).catch(() => {
          setSaveStatus('error');
        });
      }, 700);
    },
    [persistAppRecord]
  );

  const switchActiveApp = useCallback(
    (nextApp: ApplicationRecord, targetSection?: AppSection) => {
      cancelPendingAutosave();
      editSeqRef.current++;
      setSaveStatus('idle');
      setActiveApp(nextApp);
      if (targetSection) {
        setSection(targetSection);
      }
    },
    [cancelPendingAutosave]
  );

  const getFreshProfile = async (): Promise<CandidateProfile> => {
    try {
      const latest = await getCandidateProfile();
      setProfile(latest);
      return latest;
    } catch {
      return profile;
    }
  };

  // Keeps a finished job analysis so a failed match step can retry without repeating it
  const analysisCacheRef = useRef<{ key: string; analysis: JobAnalysis } | null>(null);

  const handleAnalyzeJob = async () => {
    const snapshotApp = activeAppRef.current;
    const targetAppId = snapshotApp.id;
    const op = startTrackedOperation(targetAppId, 'analyze');

    setErrorMsg(null);
    setStaleNotice(null);
    setLoadingAnalyze(true);
    try {
      const startProfile = await getFreshProfile();
      const opSnapshot = await createOperationSnapshot({
        operationId: op.operationId,
        operationType: 'analyze',
        generation: op.generation,
        application: snapshotApp,
        profile: startProfile,
      });

      const cacheKey = JSON.stringify([
        targetAppId,
        snapshotApp.jobPosting,
        settings.model,
      ]);
      const analysis =
        analysisCacheRef.current?.key === cacheKey
          ? analysisCacheRef.current.analysis
          : await analyzeJobPosting(
              snapshotApp.jobPosting,
              settings,
              op.controller.signal
            );
      analysisCacheRef.current = { key: cacheKey, analysis };
      const match = await matchCandidateToJob(
        analysis,
        startProfile,
        settings,
        op.controller.signal
      );

      const [persisted, latestProfile] = await Promise.all([
        getApplicationById(targetAppId),
        getFreshProfile(),
      ]);
      const validation = await validateAiCommit({
        snapshot: opSnapshot,
        persistedApp: persisted,
        currentActiveApp: activeAppRef.current,
        latestProfile,
        latestGeneration: opGenMapRef.current.get(op.key) ?? 0,
        deletedIds: deletedIdsRef.current,
        cancelledOperationIds: cancelledOpIdsRef.current,
      });

      if (!validation.ok) {
        if (
          validation.reason === 'job_changed' ||
          validation.reason === 'profile_changed' ||
          validation.reason === 'dependencies_changed'
        ) {
          setStaleNotice({
            message: validation.message ?? 'Inputs changed during analysis.',
            operationType: 'analyze',
          });
        }
        return;
      }

      const analysisProv = buildProvenanceFromSnapshot(opSnapshot, settings.model);
      const matchProv = {
        ...buildProvenanceFromSnapshot(opSnapshot, settings.model),
        operationType: 'match' as const,
      };

      const merged = mergeAiResultSafely({
        targetAppId,
        persistedApp: persisted,
        currentActiveApp: activeAppRef.current,
        snapshotAtStart: snapshotApp,
        applyPatch: (base) => ({
          jobTitle: analysis.jobTitle,
          companyName: analysis.clientOrCompany,
          jobAnalysis: analysis,
          candidateMatch: match,
          evaluation: null,
          strategy: null,
          provenance: {
            ...(base.provenance ?? {}),
            jobAnalysis: analysisProv,
            candidateMatch: matchProv,
            evaluation: undefined,
            strategy: undefined,
          },
        }),
      });

      await persistAppRecord(merged);
      analysisCacheRef.current = null;
      if (activeAppRef.current.id === targetAppId) {
        setSection('job-analysis');
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to analyze job posting.'
      );
    } finally {
      finishTrackedOperation(op.key, op.operationId, setLoadingAnalyze);
    }
  };

  const handleGenerateCoverLetter = async (customInstructions?: string) => {
    const snapshotApp = activeAppRef.current;
    if (!snapshotApp.jobAnalysis || !snapshotApp.candidateMatch) return;

    const targetAppId = snapshotApp.id;
    const op = startTrackedOperation(targetAppId, 'generate');

    setErrorMsg(null);
    setStaleNotice(null);
    setLoadingGenerate(true);
    try {
      const startProfile = await getFreshProfile();
      const combinedInstructions = [
        snapshotApp.additionalInstructions?.trim(),
        customInstructions?.trim(),
      ]
        .filter(Boolean)
        .join(' | ');

      const opSnapshot = await createOperationSnapshot({
        operationId: op.operationId,
        operationType: 'generate',
        generation: op.generation,
        application: snapshotApp,
        profile: startProfile,
        userInstruction: combinedInstructions || undefined,
      });

      const result = await generateCoverLetter(
        {
          jobAnalysis: snapshotApp.jobAnalysis,
          candidateMatch: snapshotApp.candidateMatch,
          candidateProfile: startProfile,
          options: {
            length: snapshotApp.coverLetterOptions.length,
            tone: snapshotApp.coverLetterOptions.tone,
            customInstructions: combinedInstructions || undefined,
          },
          settings,
        },
        op.controller.signal
      );

      const [persisted, latestProfile] = await Promise.all([
        getApplicationById(targetAppId),
        getFreshProfile(),
      ]);
      const validation = await validateAiCommit({
        snapshot: opSnapshot,
        persistedApp: persisted,
        currentActiveApp: activeAppRef.current,
        latestProfile,
        latestGeneration: opGenMapRef.current.get(op.key) ?? 0,
        deletedIds: deletedIdsRef.current,
        cancelledOperationIds: cancelledOpIdsRef.current,
      });

      if (!validation.ok) {
        if (
          validation.reason === 'job_changed' ||
          validation.reason === 'profile_changed' ||
          validation.reason === 'dependencies_changed'
        ) {
          setStaleNotice({
            message: validation.message ?? 'Inputs changed during generation.',
            operationType: 'generate',
          });
        }
        return;
      }

      const coverProv = buildProvenanceFromSnapshot(opSnapshot, settings.model);

      const merged = mergeAiResultSafely({
        targetAppId,
        persistedApp: persisted,
        currentActiveApp: activeAppRef.current,
        snapshotAtStart: snapshotApp,
        applyPatch: (base) => {
          const prevAlts = base.coverLetterAlternatives ?? {};
          const editedMap = base.manuallyEditedAlternatives ?? {};

          const mergedAlts = {
            versionA:
              editedMap.versionA && prevAlts.versionA
                ? prevAlts.versionA
                : result.versionA,
            versionB:
              editedMap.versionB && prevAlts.versionB
                ? prevAlts.versionB
                : result.versionB,
            versionC:
              editedMap.versionC && prevAlts.versionC
                ? prevAlts.versionC
                : result.versionC,
          };

          const activeKey = base.activeAlternative ?? 'versionA';
          const activeText =
            editedMap[activeKey] && base.finalCoverLetter.trim()
              ? base.finalCoverLetter
              : mergedAlts[activeKey].coverLetter;

          return {
            generatedCoverLetter: result.versionA.coverLetter,
            finalCoverLetter: activeText,
            coverLetterAlternatives: mergedAlts,
            activeAlternative: activeKey,
            instructionCompliance: result.instructionCompliance,
            evaluation: null,
            provenance: {
              ...(base.provenance ?? {}),
              coverLetter: coverProv,
              evaluation: undefined,
            },
          };
        },
      });

      await persistAppRecord(merged);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to generate cover letters.'
      );
    } finally {
      finishTrackedOperation(op.key, op.operationId, setLoadingGenerate);
    }
  };

  const handleSelectAlternative = (key: CoverLetterAlternativeKey) => {
    const selected = activeApp.coverLetterAlternatives?.[key];
    if (!selected) return;
    const updated: ApplicationRecord = {
      ...activeApp,
      version: (activeApp.version ?? 1) + 1,
      activeAlternative: key,
      finalCoverLetter: selected.coverLetter,
    };
    scheduleAutosave(updated);
  };

  const handleChangeCoverLetter = (newText: string) => {
    const activeKey: CoverLetterAlternativeKey =
      activeApp.activeAlternative ?? 'versionA';
    const currentAlt = activeApp.coverLetterAlternatives?.[activeKey];
    const words = newText.trim().split(/\s+/).filter(Boolean).length;

    const updated: ApplicationRecord = {
      ...activeApp,
      version: (activeApp.version ?? 1) + 1,
      finalCoverLetter: newText,
      manuallyEditedAlternatives: {
        ...(activeApp.manuallyEditedAlternatives ?? {}),
        [activeKey]: true,
      },
      coverLetterAlternatives: activeApp.coverLetterAlternatives
        ? {
            ...activeApp.coverLetterAlternatives,
            [activeKey]: currentAlt
              ? { ...currentAlt, coverLetter: newText, wordCount: words }
              : undefined,
          }
        : undefined,
    };
    scheduleAutosave(updated);
  };

  const handleUndoCoverLetter = () => {
    const activeKey: CoverLetterAlternativeKey =
      activeApp.activeAlternative ?? 'versionA';
    const snapshots = activeApp.coverLetterSnapshots ?? [];
    const lastIdx = [...snapshots]
      .reverse()
      .findIndex((s) => s.versionKey === activeKey);

    if (lastIdx === -1) return;
    const actualIdx = snapshots.length - 1 - lastIdx;
    const snapshot = snapshots[actualIdx];
    const remaining = snapshots.filter((_, i) => i !== actualIdx);

    const currentAlt = activeApp.coverLetterAlternatives?.[activeKey];
    const words = snapshot.text.trim().split(/\s+/).filter(Boolean).length;

    const updated: ApplicationRecord = {
      ...activeApp,
      version: (activeApp.version ?? 1) + 1,
      finalCoverLetter: snapshot.text,
      coverLetterSnapshots: remaining,
      coverLetterAlternatives: activeApp.coverLetterAlternatives
        ? {
            ...activeApp.coverLetterAlternatives,
            [activeKey]: currentAlt
              ? { ...currentAlt, coverLetter: snapshot.text, wordCount: words }
              : undefined,
          }
        : undefined,
    };
    scheduleAutosave(updated);
  };

  const handleReviseCoverLetter = async (instruction: string) => {
    const snapshotApp = activeAppRef.current;
    if (!snapshotApp.jobAnalysis || !snapshotApp.finalCoverLetter.trim()) return;

    const targetAppId = snapshotApp.id;
    const op = startTrackedOperation(targetAppId, 'revise');
    const activeKey: CoverLetterAlternativeKey =
      snapshotApp.activeAlternative ?? 'versionA';

    setErrorMsg(null);
    setStaleNotice(null);
    setLoadingRevise(true);

    const undoSnap: CoverLetterSnapshot = {
      id: `snap-${Date.now()}`,
      versionKey: activeKey,
      text: snapshotApp.finalCoverLetter,
      savedAt: new Date().toISOString(),
      reason: `Before: ${instruction}`,
    };

    const userMsg = {
      id: `msg-${Date.now()}-u`,
      role: 'user' as const,
      content: instruction,
      timestamp: new Date().toISOString(),
      targetVersion: activeKey,
    };

    try {
      const startProfile = await getFreshProfile();
      const opSnapshot = await createOperationSnapshot({
        operationId: op.operationId,
        operationType: 'revise',
        generation: op.generation,
        application: snapshotApp,
        profile: startProfile,
        selectedCoverLetterVersion: activeKey,
        coverLetterText: snapshotApp.finalCoverLetter,
        userInstruction: instruction,
      });

      const res = await reviseCoverLetter(
        {
          jobPosting: snapshotApp.jobPosting,
          jobAnalysis: snapshotApp.jobAnalysis,
          candidateMatch: snapshotApp.candidateMatch,
          candidateProfile: startProfile,
          currentCoverLetter: snapshotApp.finalCoverLetter,
          instruction,
          conversationHistory: snapshotApp.revisionHistory,
          settings,
        },
        op.controller.signal
      );

      const [persisted, latestProfile] = await Promise.all([
        getApplicationById(targetAppId),
        getFreshProfile(),
      ]);
      const validation = await validateAiCommit({
        snapshot: opSnapshot,
        persistedApp: persisted,
        currentActiveApp: activeAppRef.current,
        latestProfile,
        latestGeneration: opGenMapRef.current.get(op.key) ?? 0,
        deletedIds: deletedIdsRef.current,
        cancelledOperationIds: cancelledOpIdsRef.current,
      });

      if (!validation.ok) {
        if (
          validation.reason === 'job_changed' ||
          validation.reason === 'profile_changed' ||
          validation.reason === 'cover_letter_changed' ||
          validation.reason === 'dependencies_changed'
        ) {
          setStaleNotice({
            message: validation.message ?? 'Draft changed during AI revision.',
            operationType: 'revise',
          });
        }
        return;
      }

      const assistantMsg = {
        id: `msg-${Date.now()}-a`,
        role: 'assistant' as const,
        content: res.assistantReply,
        timestamp: new Date().toISOString(),
        summaryOfChanges: res.summaryOfChanges,
        targetVersion: activeKey,
      };
      const coverProv = buildProvenanceFromSnapshot(opSnapshot, settings.model);

      const merged = mergeAiResultSafely({
        targetAppId,
        persistedApp: persisted,
        currentActiveApp: activeAppRef.current,
        snapshotAtStart: snapshotApp,
        applyPatch: (base) => {
          const currentAlt = base.coverLetterAlternatives?.[activeKey];
          const words = res.revisedCoverLetter
            .trim()
            .split(/\s+/)
            .filter(Boolean).length;

          return {
            finalCoverLetter: res.revisedCoverLetter,
            coverLetterSnapshots: [
              ...(base.coverLetterSnapshots ?? []).slice(-14),
              undoSnap,
            ],
            coverLetterAlternatives: base.coverLetterAlternatives
              ? {
                  ...base.coverLetterAlternatives,
                  [activeKey]: currentAlt
                    ? {
                        ...currentAlt,
                        coverLetter: res.revisedCoverLetter,
                        wordCount: words,
                      }
                    : undefined,
                }
              : undefined,
            revisionHistory: [...base.revisionHistory, userMsg, assistantMsg],
            evaluation: null,
            provenance: {
              ...(base.provenance ?? {}),
              coverLetter: coverProv,
              evaluation: undefined,
            },
          };
        },
      });

      await persistAppRecord(merged);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to revise cover letter.'
      );
    } finally {
      finishTrackedOperation(op.key, op.operationId, setLoadingRevise);
    }
  };

  const handleEvaluateCoverLetter = async () => {
    const snapshotApp = activeAppRef.current;
    if (!snapshotApp.jobAnalysis || !snapshotApp.finalCoverLetter.trim()) return;

    const targetAppId = snapshotApp.id;
    const op = startTrackedOperation(targetAppId, 'evaluate');
    const activeKey: CoverLetterAlternativeKey =
      snapshotApp.activeAlternative ?? 'versionA';

    setErrorMsg(null);
    setStaleNotice(null);
    setLoadingEvaluate(true);
    try {
      const startProfile = await getFreshProfile();
      const opSnapshot = await createOperationSnapshot({
        operationId: op.operationId,
        operationType: 'evaluate',
        generation: op.generation,
        application: snapshotApp,
        profile: startProfile,
        selectedCoverLetterVersion: activeKey,
        coverLetterText: snapshotApp.finalCoverLetter,
      });

      const evaluation = await evaluateCoverLetter(
        {
          jobPosting: snapshotApp.jobPosting,
          jobAnalysis: snapshotApp.jobAnalysis,
          candidateProfile: startProfile,
          coverLetter: snapshotApp.finalCoverLetter,
          settings,
        },
        op.controller.signal
      );

      const [persisted, latestProfile] = await Promise.all([
        getApplicationById(targetAppId),
        getFreshProfile(),
      ]);
      const validation = await validateAiCommit({
        snapshot: opSnapshot,
        persistedApp: persisted,
        currentActiveApp: activeAppRef.current,
        latestProfile,
        latestGeneration: opGenMapRef.current.get(op.key) ?? 0,
        deletedIds: deletedIdsRef.current,
        cancelledOperationIds: cancelledOpIdsRef.current,
      });

      if (!validation.ok) {
        if (
          validation.reason === 'job_changed' ||
          validation.reason === 'profile_changed' ||
          validation.reason === 'cover_letter_changed' ||
          validation.reason === 'dependencies_changed'
        ) {
          setStaleNotice({
            message: validation.message ?? 'Inputs changed during evaluation.',
            operationType: 'evaluate',
          });
        }
        return;
      }

      const evalProv = buildProvenanceFromSnapshot(opSnapshot, settings.model);

      const merged = mergeAiResultSafely({
        targetAppId,
        persistedApp: persisted,
        currentActiveApp: activeAppRef.current,
        snapshotAtStart: snapshotApp,
        applyPatch: (base) => ({
          evaluation,
          provenance: {
            ...(base.provenance ?? {}),
            evaluation: evalProv,
          },
        }),
      });

      await persistAppRecord(merged);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to evaluate cover letter.'
      );
    } finally {
      finishTrackedOperation(op.key, op.operationId, setLoadingEvaluate);
    }
  };

  const handleRunStrategy = async () => {
    const snapshotApp = activeAppRef.current;
    if (!snapshotApp.jobAnalysis || !snapshotApp.candidateMatch) return;

    const targetAppId = snapshotApp.id;
    const op = startTrackedOperation(targetAppId, 'strategy');

    setErrorMsg(null);
    setStaleNotice(null);
    setLoadingStrategy(true);
    try {
      const startProfile = await getFreshProfile();
      const opSnapshot = await createOperationSnapshot({
        operationId: op.operationId,
        operationType: 'strategy',
        generation: op.generation,
        application: snapshotApp,
        profile: startProfile,
      });

      const strategy = await getApplicationStrategy(
        {
          jobAnalysis: snapshotApp.jobAnalysis,
          candidateMatch: snapshotApp.candidateMatch,
          candidateProfile: startProfile,
          settings,
        },
        op.controller.signal
      );

      const [persisted, latestProfile] = await Promise.all([
        getApplicationById(targetAppId),
        getFreshProfile(),
      ]);
      const validation = await validateAiCommit({
        snapshot: opSnapshot,
        persistedApp: persisted,
        currentActiveApp: activeAppRef.current,
        latestProfile,
        latestGeneration: opGenMapRef.current.get(op.key) ?? 0,
        deletedIds: deletedIdsRef.current,
        cancelledOperationIds: cancelledOpIdsRef.current,
      });

      if (!validation.ok) {
        if (
          validation.reason === 'job_changed' ||
          validation.reason === 'profile_changed' ||
          validation.reason === 'dependencies_changed'
        ) {
          setStaleNotice({
            message: validation.message ?? 'Inputs changed during strategy generation.',
            operationType: 'strategy',
          });
        }
        return;
      }

      const stratProv = buildProvenanceFromSnapshot(opSnapshot, settings.model);

      const merged = mergeAiResultSafely({
        targetAppId,
        persistedApp: persisted,
        currentActiveApp: activeAppRef.current,
        snapshotAtStart: snapshotApp,
        applyPatch: (base) => ({
          strategy,
          provenance: {
            ...(base.provenance ?? {}),
            strategy: stratProv,
          },
        }),
      });

      await persistAppRecord(merged);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to generate application strategy.'
      );
    } finally {
      finishTrackedOperation(op.key, op.operationId, setLoadingStrategy);
    }
  };

  const handleLoadSampleJob = (sample: SampleJobPosting) => {
    cancelPendingAutosave();
    const fresh = createEmptyApplication(settings);
    fresh.jobPosting = sample.posting;
    fresh.jobTitle = sample.title;
    fresh.companyName = sample.company;
    setRecoveredDraftNotice(false);
    scheduleAutosave(fresh);
    setSection('new-application');
  };

  const handleChangeNewAppField = (
    field: 'jobPosting' | 'jobPostingUrl' | 'additionalInstructions',
    value: string
  ) => {
    const updated: ApplicationRecord = {
      ...activeApp,
      version: (activeApp.version ?? 1) + 1,
      [field]: value,
    };
    scheduleAutosave(updated);
  };

  const handleUpdateOptions = (
    length: CoverLetterLength,
    tone: CoverLetterTone
  ) => {
    const updated: ApplicationRecord = {
      ...activeApp,
      version: (activeApp.version ?? 1) + 1,
      coverLetterOptions: { length, tone },
    };
    scheduleAutosave(updated);
  };

  const handleUpdateStatus = async (id: string, status: ApplicationStatus) => {
    const target = applications.find((a) => a.id === id);
    if (!target || deletedIdsRef.current.has(id)) return;
    await persistAppRecord({
      ...target,
      version: (target.version ?? 1) + 1,
      status,
    });
  };

  const handleProfileUpdate = async (nextProfile: CandidateProfile) => {
    setErrorMsg(null);
    try {
      const result = await applyProfileChangeAndInvalidate({
        nextProfile,
        applications,
        activeApp: activeAppRef.current,
        saveProfile: saveCandidateProfile,
        getApplicationById,
        saveApplication,
        deletedIds: deletedIdsRef.current,
      });
      setProfile(result.savedProfile);
      setActiveApp(result.updatedActiveApp);
      setApplications(result.updatedApplications);
      if (result.persistenceErrors.length > 0) {
        setErrorMsg(
          `Profile saved, but failed to persist outdated status for ${result.persistenceErrors.length} application(s): ${result.persistenceErrors[0].message}`
        );
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to save candidate profile or update application provenance.'
      );
      throw err;
    }
  };

  const handleDeleteApp = async (id: string) => {
    deletedIdsRef.current.add(id);
    abortAppOperations(id);
    if (pendingAutosaveAppIdRef.current === id) {
      cancelPendingAutosave();
    }
    if (activeAppRef.current.id === id) {
      cancelPendingAutosave();
      editSeqRef.current++;
      setActiveApp(createEmptyApplication(settings));
      setSaveStatus('idle');
    }
    await deleteApplication(id);
    setApplications((prev) => prev.filter((a) => a.id !== id));
  };

  const handleExportJson = async () => {
    const bundle = await exportWorkspaceBundle();
    downloadJsonFile(
      `olj-assistant-backup-${new Date().toISOString().slice(0, 10)}.json`,
      bundle
    );
  };

  const handleImportJson = async (rawJson: string) => {
    cancelPendingAutosave();
    const res = await importWorkspaceBundle(rawJson);
    deletedIdsRef.current.clear();
    setProfile(res.profile);
    setApplications(res.applications);
    if (res.applications.length > 0) {
      switchActiveApp(res.applications[0]);
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar
        activeSection={section}
        onSelectSection={setSection}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
        activeJobTitle={activeApp.jobTitle || undefined}
        health={health}
        hasCustomKey={Boolean(settings.customApiKey?.trim())}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-slate-900">
            OLJ Cover Letter Assistant
          </span>
          <div className="w-8" />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {staleNotice && (
            <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div>
                  <span className="font-semibold">Inputs changed while AI was running: </span>
                  <span>{staleNotice.message}</span>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {staleNotice.operationType === 'analyze' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStaleNotice(null);
                      void handleAnalyzeJob();
                    }}
                    className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    Re-analyze
                  </button>
                )}
                {staleNotice.operationType === 'generate' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStaleNotice(null);
                      void handleGenerateCoverLetter();
                    }}
                    className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    Regenerate
                  </button>
                )}
                {staleNotice.operationType === 'evaluate' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStaleNotice(null);
                      void handleEvaluateCoverLetter();
                    }}
                    className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    Re-evaluate
                  </button>
                )}
                {staleNotice.operationType === 'strategy' && (
                  <button
                    type="button"
                    onClick={() => {
                      setStaleNotice(null);
                      void handleRunStrategy();
                    }}
                    className="rounded-lg bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    Re-run Strategy
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStaleNotice(null)}
                  className="rounded p-0.5 text-amber-600 hover:bg-amber-100"
                  aria-label="Dismiss stale notice"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mb-5 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="rounded p-0.5 text-rose-500 hover:bg-rose-100"
                aria-label="Dismiss error"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {section === 'dashboard' && (
            <DashboardView
              profile={profile}
              applications={applications}
              onStartNew={() => {
                setRecoveredDraftNotice(false);
                switchActiveApp(
                  createEmptyApplication(settings),
                  'new-application'
                );
              }}
              onLoadSampleJob={handleLoadSampleJob}
              onOpenApplication={(app) => {
                switchActiveApp(
                  app,
                  app.finalCoverLetter
                    ? 'cover-letter-editor'
                    : app.jobAnalysis
                      ? 'job-analysis'
                      : 'new-application'
                );
              }}
              onNavigate={setSection}
            />
          )}

          {section === 'new-application' && (
            <NewApplicationView
              application={activeApp}
              loadingAnalyze={loadingAnalyze}
              saveStatus={saveStatus}
              recoveredDraftNotice={recoveredDraftNotice}
              onDismissRecoveredNotice={() => setRecoveredDraftNotice(false)}
              onChangeField={handleChangeNewAppField}
              onSelectSampleJob={handleLoadSampleJob}
              onAnalyzeJob={handleAnalyzeJob}
              onStartBlank={() => {
                setRecoveredDraftNotice(false);
                switchActiveApp(createEmptyApplication(settings));
              }}
              onNavigate={setSection}
            />
          )}

          {section === 'job-analysis' && (
            <JobAnalysisView
              application={activeApp}
              loadingStrategy={loadingStrategy}
              onRunStrategy={handleRunStrategy}
              onProceedToCoverLetter={() => setSection('cover-letter-editor')}
              onGoToNewApplication={() => setSection('new-application')}
            />
          )}

          {section === 'cover-letter-editor' && (
            <CoverLetterEditorView
              application={activeApp}
              profile={profile}
              loadingGenerate={loadingGenerate}
              loadingRevise={loadingRevise}
              loadingEvaluate={loadingEvaluate}
              saveStatus={saveStatus}
              onUpdateOptions={handleUpdateOptions}
              onGenerateCoverLetter={handleGenerateCoverLetter}
              onSelectAlternative={handleSelectAlternative}
              onChangeCoverLetter={handleChangeCoverLetter}
              onUndoCoverLetter={handleUndoCoverLetter}
              onReviseCoverLetter={handleReviseCoverLetter}
              onEvaluateCoverLetter={handleEvaluateCoverLetter}
              onChangeStatus={(status) => {
                void persistAppRecord({
                  ...activeApp,
                  version: (activeApp.version ?? 1) + 1,
                  status,
                }).catch((err) =>
                  setErrorMsg(
                    err instanceof Error
                      ? err.message
                      : 'Failed to save application status.'
                  )
                );
              }}
              onGoToNewApplication={() => setSection('new-application')}
            />
          )}

          {section === 'application-history' && (
            <ApplicationHistoryView
              applications={applications}
              onOpenApplication={(app) => {
                switchActiveApp(
                  app,
                  app.finalCoverLetter
                    ? 'cover-letter-editor'
                    : app.jobAnalysis
                      ? 'job-analysis'
                      : 'new-application'
                );
              }}
              onUpdateStatus={handleUpdateStatus}
              onDeleteApplication={handleDeleteApp}
              onExportJson={handleExportJson}
              onImportJson={handleImportJson}
            />
          )}

          {section === 'candidate-profile' && (
            <CandidateProfileView
              profile={profile}
              onSaveProfile={handleProfileUpdate}
              onResetProfile={() =>
                handleProfileUpdate({
                  ...DEFAULT_CANDIDATE_PROFILE,
                  updatedAt: new Date().toISOString(),
                })
              }
              onExportJson={handleExportJson}
            />
          )}

          {section === 'ai-settings' && (
            <AISettingsView
              settings={settings}
              health={health}
              onSaveSettings={(next) => {
                saveAISettings(next);
                setSettings(next);
              }}
              onRefreshHealth={refreshHealth}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
