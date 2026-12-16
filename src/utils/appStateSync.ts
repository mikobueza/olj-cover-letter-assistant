import type {
  AiArtifactProvenanceMap,
  AiResultProvenance,
  ApplicationRecord,
  CandidateProfile,
} from '../types';
import {
  type AiOperationSnapshot,
  computeJobDescriptionFingerprint,
  computeOperationDependencyFingerprint,
  computeProfileFingerprint,
  computeTextFingerprint,
} from './fingerprint';

export interface AiGuardContext {
  targetAppId: string;
  startedOpSeq: number;
  latestOpSeq: number;
  deletedIds: ReadonlySet<string>;
}

export function shouldCommitAiResult(ctx: AiGuardContext): boolean {
  if (ctx.deletedIds.has(ctx.targetAppId)) return false;
  if (ctx.startedOpSeq < ctx.latestOpSeq) return false;
  return true;
}

export type StaleCommitReason =
  | 'deleted'
  | 'cancelled'
  | 'superseded'
  | 'missing_app'
  | 'job_changed'
  | 'profile_changed'
  | 'cover_letter_changed'
  | 'dependencies_changed';

export interface AiCommitValidationResult {
  ok: boolean;
  reason?: StaleCommitReason;
  message?: string;
}

/**
 * Validates that an AI operation's captured input snapshot and operation-specific
 * dependencies are still valid before committing results into the target application record.
 */
export async function validateAiCommit(params: {
  snapshot: AiOperationSnapshot;
  persistedApp: ApplicationRecord | null;
  currentActiveApp: ApplicationRecord;
  latestProfile: CandidateProfile;
  latestGeneration: number;
  deletedIds: ReadonlySet<string>;
  cancelledOperationIds?: ReadonlySet<string>;
}): Promise<AiCommitValidationResult> {
  const {
    snapshot,
    persistedApp,
    currentActiveApp,
    latestProfile,
    latestGeneration,
    deletedIds,
    cancelledOperationIds,
  } = params;

  if (deletedIds.has(snapshot.applicationId)) {
    return {
      ok: false,
      reason: 'deleted',
      message: 'Application was deleted while AI processing was running.',
    };
  }

  if (cancelledOperationIds?.has(snapshot.operationId)) {
    return {
      ok: false,
      reason: 'cancelled',
      message: 'AI operation was cancelled.',
    };
  }

  if (snapshot.generation < latestGeneration) {
    return {
      ok: false,
      reason: 'superseded',
      message: 'A newer AI request superseded this operation.',
    };
  }

  const sameActive = currentActiveApp.id === snapshot.applicationId;
  const targetApp =
    sameActive && persistedApp
      ? (currentActiveApp.version ?? 0) >= (persistedApp.version ?? 0)
        ? currentActiveApp
        : persistedApp
      : persistedApp ?? (sameActive ? currentActiveApp : null);

  if (!targetApp) {
    return {
      ok: false,
      reason: 'missing_app',
      message: 'Target application record no longer exists.',
    };
  }

  const [currentJobFp, currentProfileFp] = await Promise.all([
    computeJobDescriptionFingerprint(
      targetApp.jobPosting,
      targetApp.additionalInstructions
    ),
    computeProfileFingerprint(latestProfile),
  ]);

  if (currentJobFp !== snapshot.jobDescriptionFingerprint) {
    return {
      ok: false,
      reason: 'job_changed',
      message:
        'Job posting or instructions changed while Gemini was processing. Your edits were preserved — re-run to analyze the updated posting.',
    };
  }

  // Candidate profile is required by ALL operations, including Analyze (which runs candidate matching).
  if (currentProfileFp !== snapshot.candidateProfileFingerprint) {
    return {
      ok: false,
      reason: 'profile_changed',
      message:
        'Your candidate profile changed while Gemini was processing. Re-run to use your latest qualifications.',
    };
  }

  if (
    snapshot.selectedCoverLetterVersion &&
    snapshot.coverLetterTextFingerprint !== undefined
  ) {
    const currentVersion = targetApp.activeAlternative ?? 'versionA';
    if (currentVersion !== snapshot.selectedCoverLetterVersion) {
      return {
        ok: false,
        reason: 'cover_letter_changed',
        message:
          'Active cover letter version changed while Gemini was processing. Your current draft was preserved.',
      };
    }

    const currentText =
      targetApp.coverLetterAlternatives?.[currentVersion]?.coverLetter ??
      targetApp.finalCoverLetter;
    const currentTextFp = await computeTextFingerprint(currentText);
    if (currentTextFp !== snapshot.coverLetterTextFingerprint) {
      return {
        ok: false,
        reason: 'cover_letter_changed',
        message:
          'You edited the cover letter while Gemini was processing. Your manual edits were preserved — re-run if needed.',
      };
    }
  }

  const currentDepFp = await computeOperationDependencyFingerprint({
    operationType: snapshot.operationType,
    application: targetApp,
    candidateProfileFingerprint: currentProfileFp,
    selectedCoverLetterVersion: snapshot.selectedCoverLetterVersion,
    userInstruction: snapshot.userInstruction,
  });

  if (currentDepFp !== snapshot.operationInputFingerprint) {
    return {
      ok: false,
      reason: 'dependencies_changed',
      message:
        'Relevant inputs (such as job analysis, matching, cover letter options, or revision context) changed while Gemini was processing. Re-run to use the updated inputs.',
    };
  }

  return { ok: true };
}

function markOutdated(
  prov: AiResultProvenance | undefined,
  reason: string
): AiResultProvenance | undefined {
  if (!prov) return undefined;
  return {
    ...prov,
    freshnessStatus: 'Outdated',
    invalidationReason: reason,
  };
}

export function invalidateProvenanceForProfileChange(
  app: ApplicationRecord,
  newProfileFingerprint: string
): ApplicationRecord {
  const prov = app.provenance;
  if (!prov) return app;

  const reason =
    'Your candidate profile has changed since this result was generated. Review or regenerate it to use your latest qualifications.';

  const nextProv: AiArtifactProvenanceMap = { ...prov };
  let changed = false;

  const keys: Array<keyof AiArtifactProvenanceMap> = [
    'candidateMatch',
    'coverLetter',
    'evaluation',
    'strategy',
  ];

  for (const key of keys) {
    const item = nextProv[key];
    if (
      item &&
      item.candidateProfileFingerprint &&
      item.candidateProfileFingerprint !== newProfileFingerprint &&
      item.freshnessStatus === 'Current'
    ) {
      nextProv[key] = markOutdated(item, reason);
      changed = true;
    }
  }

  return changed ? { ...app, provenance: nextProv } : app;
}

export function invalidateProvenanceForJobChange(
  app: ApplicationRecord,
  newJobFingerprint: string
): ApplicationRecord {
  const prov = app.provenance;
  if (!prov) return app;

  const reason =
    'The job posting changed since this result was generated. Re-analyze or regenerate to reflect the updated posting.';

  const nextProv: AiArtifactProvenanceMap = { ...prov };
  let changed = false;

  const keys: Array<keyof AiArtifactProvenanceMap> = [
    'jobAnalysis',
    'candidateMatch',
    'coverLetter',
    'evaluation',
    'strategy',
  ];

  for (const key of keys) {
    const item = nextProv[key];
    if (
      item &&
      item.jobDescriptionFingerprint &&
      item.jobDescriptionFingerprint !== newJobFingerprint &&
      item.freshnessStatus === 'Current'
    ) {
      nextProv[key] = markOutdated(item, reason);
      changed = true;
    }
  }

  return changed ? { ...app, provenance: nextProv } : app;
}

/**
 * Unified profile-change invalidation and persistence workflow used by both
 * profile updates and profile resets. Preserves historical outputs, updates
 * active + history records, persists every affected record safely without
 * overwriting newer edits, and surfaces persistence failures.
 */
export async function applyProfileChangeAndInvalidate(params: {
  nextProfile: CandidateProfile;
  applications: ApplicationRecord[];
  activeApp: ApplicationRecord;
  saveProfile: (profile: CandidateProfile) => Promise<CandidateProfile>;
  getApplicationById: (id: string) => Promise<ApplicationRecord | null>;
  saveApplication: (
    app: ApplicationRecord,
    options?: { requireExisting?: boolean }
  ) => Promise<ApplicationRecord>;
  deletedIds?: ReadonlySet<string>;
}): Promise<{
  savedProfile: CandidateProfile;
  updatedActiveApp: ApplicationRecord;
  updatedApplications: ApplicationRecord[];
  persistenceErrors: Array<{ appId: string; message: string }>;
}> {
  const savedProfile = await params.saveProfile(params.nextProfile);
  const newFp =
    savedProfile.profileFingerprint ||
    (await computeProfileFingerprint(savedProfile));

  const persistenceErrors: Array<{ appId: string; message: string }> = [];
  const updatedMap = new Map<string, ApplicationRecord>();

  const candidates = new Map<string, ApplicationRecord>();
  for (const app of params.applications) {
    candidates.set(app.id, app);
  }
  candidates.set(params.activeApp.id, params.activeApp);

  for (const [id, app] of candidates.entries()) {
    if (params.deletedIds?.has(id)) continue;

    const invalidated = invalidateProvenanceForProfileChange(app, newFp);
    if (invalidated === app) {
      updatedMap.set(id, app);
      continue;
    }

    // Re-read latest persisted record before saving so we never overwrite newer edits
    try {
      const latestPersisted = await params.getApplicationById(id);
      const base =
        latestPersisted && (latestPersisted.version ?? 0) > (app.version ?? 0)
          ? invalidateProvenanceForProfileChange(latestPersisted, newFp)
          : invalidated;

      const hasPersisted = Boolean(latestPersisted);
      const isInHistory = params.applications.some((a) => a.id === id);

      if (hasPersisted || isInHistory) {
        const persisted = await params.saveApplication(
          {
            ...base,
            version: (base.version ?? 1) + 1,
          },
          hasPersisted ? { requireExisting: true } : undefined
        );
        updatedMap.set(id, persisted);
      } else {
        updatedMap.set(id, base);
      }
    } catch (err) {
      updatedMap.set(id, invalidated);
      persistenceErrors.push({
        appId: id,
        message:
          err instanceof Error
            ? err.message
            : 'Failed to persist invalidated application provenance.',
      });
    }
  }

  const updatedActiveApp =
    updatedMap.get(params.activeApp.id) ??
    invalidateProvenanceForProfileChange(params.activeApp, newFp);

  const updatedApplications = params.applications
    .filter((a) => !params.deletedIds?.has(a.id))
    .map((a) => updatedMap.get(a.id) ?? a);

  return {
    savedProfile,
    updatedActiveApp,
    updatedApplications,
    persistenceErrors,
  };
}

/**
 * Safely merges AI output onto the freshest available application record
 * (re-read persisted record + current in-memory record if still on the same app),
 * preserving user edits made while the AI request was in flight.
 */
export function mergeAiResultSafely(params: {
  targetAppId: string;
  persistedApp: ApplicationRecord | null;
  currentActiveApp: ApplicationRecord;
  snapshotAtStart: ApplicationRecord;
  applyPatch: (base: ApplicationRecord) => Partial<ApplicationRecord>;
}): ApplicationRecord {
  const { targetAppId, persistedApp, currentActiveApp, snapshotAtStart, applyPatch } =
    params;

  const sameActiveApp = currentActiveApp.id === targetAppId;

  let base: ApplicationRecord;
  if (sameActiveApp && persistedApp) {
    base =
      (currentActiveApp.version ?? 0) >= (persistedApp.version ?? 0)
        ? currentActiveApp
        : persistedApp;
  } else if (persistedApp) {
    base = persistedApp;
  } else if (sameActiveApp) {
    base = currentActiveApp;
  } else {
    base = snapshotAtStart;
  }

  const patch = applyPatch(base);

  return {
    ...base,
    ...patch,
    id: targetAppId,
    version: Math.max(base.version ?? 1, snapshotAtStart.version ?? 1) + 1,
    updatedAt: new Date().toISOString(),
  };
}
