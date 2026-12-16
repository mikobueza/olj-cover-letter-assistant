import { z } from 'zod';
import { DEFAULT_CANDIDATE_PROFILE } from '../data/defaultProfile';
import type {
  AISettings,
  AiArtifactProvenanceMap,
  AiOperationType,
  AiResultProvenance,
  ApplicationRecord,
  CandidateProfile,
} from '../types';
import { computeProfileFingerprint } from '../utils/fingerprint';

const DB_NAME = 'olj-cover-letter-assistant-db';
const DB_VERSION = 3;
const PROFILE_STORE = 'profile';
const APPLICATIONS_STORE = 'applications';
const PROFILE_KEY = 'primary-candidate-profile';
const SETTINGS_STORAGE_KEY = 'olj-assistant-ai-settings';

export const DEFAULT_AI_SETTINGS: AISettings = {
  model: 'gemini-4-hydrogen',
  temperature: 0.4,
  maxOutputTokens: 16384,
  defaultLength: 'Standard',
  defaultTone: 'Professional',
  customApiKey: '',
};

export function migrateCandidateProfile(
  raw: Partial<CandidateProfile>
): CandidateProfile {
  const skills = Array.isArray(raw.skills)
    ? raw.skills
    : DEFAULT_CANDIDATE_PROFILE.skills;

  const technicalSkills = Array.isArray(raw.technicalSkills)
    ? raw.technicalSkills.map((item) => ({
        ...item,
        level: item.level ?? ('Not Assessed' as const),
      }))
    : skills.map((name, idx) => ({
        id: `ts-migrated-${idx}`,
        name,
        level: 'Not Assessed' as const,
      }));

  const softwareProficiency = Array.isArray(raw.softwareProficiency)
    ? raw.softwareProficiency.map((item) => ({
        ...item,
        level: item.level ?? ('Not Assessed' as const),
      }))
    : DEFAULT_CANDIDATE_PROFILE.softwareProficiency ?? [];

  return {
    schemaVersion: 3,
    fullName: raw.fullName ?? DEFAULT_CANDIDATE_PROFILE.fullName,
    location: raw.location ?? DEFAULT_CANDIDATE_PROFILE.location,
    education: Array.isArray(raw.education)
      ? raw.education
      : DEFAULT_CANDIDATE_PROFILE.education,
    credentials: Array.isArray(raw.credentials)
      ? raw.credentials
      : DEFAULT_CANDIDATE_PROFILE.credentials,
    employmentBackground: Array.isArray(raw.employmentBackground)
      ? raw.employmentBackground
      : DEFAULT_CANDIDATE_PROFILE.employmentBackground,
    skills,
    technicalSkills,
    softwareProficiency,
    additionalTraining: Array.isArray(raw.additionalTraining)
      ? raw.additionalTraining
      : DEFAULT_CANDIDATE_PROFILE.additionalTraining,
    performanceMetrics: Array.isArray(raw.performanceMetrics)
      ? raw.performanceMetrics
      : DEFAULT_CANDIDATE_PROFILE.performanceMetrics,
    achievements: Array.isArray(raw.achievements) ? raw.achievements : [],
    personalProjects: Array.isArray(raw.personalProjects)
      ? raw.personalProjects
      : [],
    careerObjectives: Array.isArray(raw.careerObjectives)
      ? raw.careerObjectives
      : DEFAULT_CANDIDATE_PROFILE.careerObjectives,
    additionalNotes:
      raw.additionalNotes ?? DEFAULT_CANDIDATE_PROFILE.additionalNotes,
    profileRevision:
      typeof raw.profileRevision === 'number' && raw.profileRevision >= 1
        ? raw.profileRevision
        : 1,
    profileFingerprint: raw.profileFingerprint,
    updatedAt: raw.updatedAt ?? new Date().toISOString(),
  };
}

function makeLegacyProvenance(
  operationType: AiOperationType,
  timestamp: string
): AiResultProvenance {
  return {
    operationType,
    generatedAt: timestamp,
    freshnessStatus: 'Needs Review',
    provenanceUnavailable: true,
    invalidationReason: 'Provenance unavailable — review recommended.',
  };
}

export function migrateApplicationRecord(
  raw: Partial<ApplicationRecord> & { id: string }
): ApplicationRecord {
  const now = new Date().toISOString();
  const fallbackTs = raw.updatedAt ?? raw.createdAt ?? now;
  const existingProv: AiArtifactProvenanceMap = { ...(raw.provenance ?? {}) };

  if (raw.jobAnalysis && !existingProv.jobAnalysis) {
    existingProv.jobAnalysis = makeLegacyProvenance('analyze', fallbackTs);
  }
  if (raw.candidateMatch && !existingProv.candidateMatch) {
    existingProv.candidateMatch = makeLegacyProvenance('match', fallbackTs);
  }
  if (
    (raw.generatedCoverLetter?.trim() || raw.finalCoverLetter?.trim()) &&
    !existingProv.coverLetter
  ) {
    existingProv.coverLetter = makeLegacyProvenance('generate', fallbackTs);
  }
  if (raw.evaluation && !existingProv.evaluation) {
    existingProv.evaluation = makeLegacyProvenance('evaluate', fallbackTs);
  }
  if (raw.strategy && !existingProv.strategy) {
    existingProv.strategy = makeLegacyProvenance('strategy', fallbackTs);
  }

  return {
    schemaVersion: 3,
    version: typeof raw.version === 'number' ? raw.version : 1,
    id: raw.id,
    jobTitle: raw.jobTitle ?? '',
    companyName: raw.companyName ?? '',
    jobPostingUrl: raw.jobPostingUrl ?? '',
    additionalInstructions: raw.additionalInstructions ?? '',
    jobPosting: raw.jobPosting ?? '',
    jobAnalysis: raw.jobAnalysis ?? null,
    candidateMatch: raw.candidateMatch ?? null,
    generatedCoverLetter: raw.generatedCoverLetter ?? '',
    finalCoverLetter: raw.finalCoverLetter ?? '',
    coverLetterAlternatives: raw.coverLetterAlternatives ?? undefined,
    activeAlternative: raw.activeAlternative ?? 'versionA',
    manuallyEditedAlternatives: raw.manuallyEditedAlternatives ?? {},
    instructionCompliance: raw.instructionCompliance ?? [],
    coverLetterSnapshots: Array.isArray(raw.coverLetterSnapshots)
      ? raw.coverLetterSnapshots
      : [],
    coverLetterOptions: raw.coverLetterOptions ?? {
      length: 'Standard',
      tone: 'Professional',
    },
    revisionHistory: Array.isArray(raw.revisionHistory)
      ? raw.revisionHistory
      : [],
    evaluation: raw.evaluation ?? null,
    strategy: raw.strategy ?? null,
    provenance: existingProv,
    status: raw.status ?? 'Draft',
    createdAt: raw.createdAt ?? now,
    updatedAt: raw.updatedAt ?? now,
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(PROFILE_STORE)) {
        db.createObjectStore(PROFILE_STORE, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(APPLICATIONS_STORE)) {
        const appStore = db.createObjectStore(APPLICATIONS_STORE, {
          keyPath: 'id',
        });
        appStore.createIndex('updatedAt', 'updatedAt', { unique: false });
        appStore.createIndex('status', 'status', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB.'));
  });
}

function runTransaction<T>(
  db: IDBDatabase,
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore, setResult: (val: T) => void) => void,
  errorFallback: string
): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let hasResult = false;
    let resultValue: T;

    const setResult = (val: T) => {
      hasResult = true;
      resultValue = val;
    };

    tx.oncomplete = () => {
      if (hasResult) {
        resolve(resultValue);
      } else {
        resolve(undefined as T);
      }
    };
    tx.onerror = () => reject(tx.error ?? new Error(errorFallback));
    tx.onabort = () =>
      reject(tx.error ?? new Error(`${errorFallback} (transaction aborted)`));

    executor(store, setResult);
  });
}

export async function getCandidateProfile(): Promise<CandidateProfile> {
  const db = await openDatabase();
  return runTransaction<CandidateProfile>(
    db,
    PROFILE_STORE,
    'readwrite',
    (store, setResult) => {
      const req = store.get(PROFILE_KEY);
      req.onsuccess = () => {
        const record = req.result as
          | { key: string; data: CandidateProfile }
          | undefined;
        if (record?.data) {
          const migrated = migrateCandidateProfile(record.data);
          if ((record.data.schemaVersion ?? 1) < 3) {
            store.put({ key: PROFILE_KEY, data: migrated });
          }
          setResult(migrated);
        } else {
          const seeded = migrateCandidateProfile(DEFAULT_CANDIDATE_PROFILE);
          store.put({ key: PROFILE_KEY, data: seeded });
          setResult(seeded);
        }
      };
    },
    'Failed to load candidate profile.'
  );
}

export async function computeNextProfileVersion(
  incoming: CandidateProfile,
  previous?: CandidateProfile | null
): Promise<CandidateProfile> {
  const migrated = migrateCandidateProfile(incoming);
  const newFingerprint = await computeProfileFingerprint(migrated);

  if (!previous) {
    return {
      ...migrated,
      profileRevision: migrated.profileRevision ?? 1,
      profileFingerprint: newFingerprint,
    };
  }

  const prevFingerprint =
    previous.profileFingerprint || (await computeProfileFingerprint(previous));
  const changed = newFingerprint !== prevFingerprint;
  const prevRev = previous.profileRevision ?? 1;

  return {
    ...migrated,
    profileRevision: changed ? prevRev + 1 : prevRev,
    profileFingerprint: newFingerprint,
  };
}

export async function saveCandidateProfile(
  profile: CandidateProfile
): Promise<CandidateProfile> {
  const db = await openDatabase();
  const existing = await runTransaction<CandidateProfile | null>(
    db,
    PROFILE_STORE,
    'readonly',
    (store, setResult) => {
      const req = store.get(PROFILE_KEY);
      req.onsuccess = () => {
        const record = req.result as
          | { key: string; data: CandidateProfile }
          | undefined;
        setResult(record?.data ? migrateCandidateProfile(record.data) : null);
      };
    },
    'Failed to read existing candidate profile.'
  );

  const versioned = await computeNextProfileVersion(
    {
      ...profile,
      updatedAt: new Date().toISOString(),
    },
    existing
  );

  return runTransaction<CandidateProfile>(
    db,
    PROFILE_STORE,
    'readwrite',
    (store, setResult) => {
      store.put({ key: PROFILE_KEY, data: versioned });
      setResult(versioned);
    },
    'Failed to save candidate profile.'
  );
}

export async function listApplications(): Promise<ApplicationRecord[]> {
  const db = await openDatabase();
  return runTransaction<ApplicationRecord[]>(
    db,
    APPLICATIONS_STORE,
    'readonly',
    (store, setResult) => {
      const req = store.getAll();
      req.onsuccess = () => {
        const rawItems = (req.result as ApplicationRecord[]) || [];
        const items = rawItems.map((item) => migrateApplicationRecord(item));
        items.sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
        setResult(items);
      };
    },
    'Failed to list applications.'
  );
}

export async function getApplicationById(
  id: string
): Promise<ApplicationRecord | null> {
  const db = await openDatabase();
  return runTransaction<ApplicationRecord | null>(
    db,
    APPLICATIONS_STORE,
    'readonly',
    (store, setResult) => {
      const req = store.get(id);
      req.onsuccess = () => {
        const raw = req.result as ApplicationRecord | undefined;
        setResult(raw ? migrateApplicationRecord(raw) : null);
      };
    },
    'Failed to read application record.'
  );
}

/**
 * Race-condition-safe IndexedDB save awaiting full transaction completion.
 * - Checks stored `version` so older async saves never overwrite newer edits.
 * - Supports `requireExisting` so delayed saves cannot recreate deleted records.
 */
export async function saveApplication(
  application: ApplicationRecord,
  options?: { requireExisting?: boolean }
): Promise<ApplicationRecord> {
  const db = await openDatabase();
  const normalized = migrateApplicationRecord(application);
  const incomingVersion = normalized.version ?? 1;

  return runTransaction<ApplicationRecord>(
    db,
    APPLICATIONS_STORE,
    'readwrite',
    (store, setResult) => {
      const getReq = store.get(normalized.id);
      getReq.onsuccess = () => {
        const existing = getReq.result as ApplicationRecord | undefined;

        if (!existing && options?.requireExisting) {
          throw new Error('Application was deleted; skipping stale save.');
        }

        const existingVersion = existing?.version ?? 0;
        if (existing && existingVersion > incomingVersion) {
          setResult(migrateApplicationRecord(existing));
          return;
        }

        const nextRecord: ApplicationRecord = {
          ...normalized,
          version: Math.max(existingVersion + 1, incomingVersion),
          updatedAt: new Date().toISOString(),
        };

        store.put(nextRecord);
        setResult(nextRecord);
      };
    },
    'Failed to save application.'
  );
}

export async function deleteApplication(id: string): Promise<void> {
  const db = await openDatabase();
  return runTransaction<void>(
    db,
    APPLICATIONS_STORE,
    'readwrite',
    (store) => {
      store.delete(id);
    },
    'Failed to delete application.'
  );
}

export interface ExportBundle {
  version: number;
  exportedAt: string;
  profile: CandidateProfile;
  applications: ApplicationRecord[];
}

const importBundleSchema = z.object({
  version: z.number().optional(),
  exportedAt: z.string().optional(),
  profile: z.record(z.string(), z.unknown()).optional(),
  applications: z
    .array(
      z
        .object({
          id: z.string().min(1),
          jobPosting: z.string(),
        })
        .passthrough()
    )
    .optional(),
});

export async function exportWorkspaceBundle(): Promise<ExportBundle> {
  const [profile, applications] = await Promise.all([
    getCandidateProfile(),
    listApplications(),
  ]);
  return {
    version: 3,
    exportedAt: new Date().toISOString(),
    profile,
    applications,
  };
}

export async function importWorkspaceBundle(
  rawJson: string
): Promise<{ profile: CandidateProfile; applications: ApplicationRecord[] }> {
  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawJson);
  } catch {
    throw new Error('Corrupted JSON file: unable to parse JSON syntax.');
  }

  const validated = importBundleSchema.safeParse(parsedRaw);
  if (!validated.success) {
    throw new Error(
      `Invalid backup structure: ${validated.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ')}`
    );
  }

  const parsed = validated.data;
  const savedProfile = parsed.profile
    ? await saveCandidateProfile(
        migrateCandidateProfile(parsed.profile as Partial<CandidateProfile>)
      )
    : await getCandidateProfile();

  if (Array.isArray(parsed.applications)) {
    const seenIds = new Set<string>();
    for (const rawApp of parsed.applications) {
      if (seenIds.has(rawApp.id)) continue;
      seenIds.add(rawApp.id);
      const migrated = migrateApplicationRecord(
        rawApp as Partial<ApplicationRecord> & { id: string }
      );
      await saveApplication({ ...migrated, version: (migrated.version ?? 1) + 100 });
    }
  }

  const applications = await listApplications();
  return { profile: savedProfile, applications };
}

export function loadAISettings(): AISettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_AI_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AISettings>;
    return {
      ...DEFAULT_AI_SETTINGS,
      model: parsed.model ?? DEFAULT_AI_SETTINGS.model,
      temperature: parsed.temperature ?? DEFAULT_AI_SETTINGS.temperature,
      maxOutputTokens:
        parsed.maxOutputTokens ?? DEFAULT_AI_SETTINGS.maxOutputTokens,
      defaultLength: parsed.defaultLength ?? DEFAULT_AI_SETTINGS.defaultLength,
      defaultTone: parsed.defaultTone ?? DEFAULT_AI_SETTINGS.defaultTone,
      customApiKey: '',
    };
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export function saveAISettings(settings: AISettings): AISettings {
  const safeToPersist = {
    model: settings.model,
    temperature: settings.temperature,
    maxOutputTokens: settings.maxOutputTokens,
    defaultLength: settings.defaultLength,
    defaultTone: settings.defaultTone,
  };
  localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(safeToPersist));
  return settings;
}
