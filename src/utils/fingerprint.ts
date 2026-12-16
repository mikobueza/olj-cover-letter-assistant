import type {
  AiOperationType,
  AiResultProvenance,
  ApplicationRecord,
  CandidateProfile,
  CoverLetterAlternativeKey,
} from '../types';

/**
 * Recursively sorts object keys so semantically identical payloads
 * always produce the exact same canonical JSON string.
 */
export function canonicalStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalStringify(item)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  const entries = keys.map(
    (k) => `${JSON.stringify(k)}:${canonicalStringify(obj[k])}`
  );
  return `{${entries.join(',')}}`;
}

/**
 * Computes a deterministic SHA-256 hex digest using Web Crypto API
 * (with Node 18 fallback when globalThis.crypto.subtle is absent).
 */
export async function sha256Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);

  const subtle = globalThis.crypto?.subtle;
  if (subtle) {
    const hashBuffer = await subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  // Node 18 fallback when globalThis.crypto.subtle is not exposed globally
  const nodeCrypto = await import(/* @vite-ignore */ 'node:crypto');
  return nodeCrypto.createHash('sha256').update(input).digest('hex');
}

/**
 * Fingerprints only qualification-relevant candidate profile fields.
 * Excludes metadata such as `updatedAt`, `profileRevision`, `profileFingerprint`, and `schemaVersion`.
 */
export async function computeProfileFingerprint(
  profile: CandidateProfile
): Promise<string> {
  const relevant = {
    fullName: profile.fullName.trim(),
    location: profile.location.trim(),
    education: profile.education,
    credentials: profile.credentials,
    employmentBackground: profile.employmentBackground,
    skills: profile.skills,
    technicalSkills: profile.technicalSkills ?? [],
    softwareProficiency: profile.softwareProficiency ?? [],
    additionalTraining: profile.additionalTraining,
    performanceMetrics: profile.performanceMetrics,
    achievements: profile.achievements ?? [],
    personalProjects: profile.personalProjects ?? [],
    careerObjectives: profile.careerObjectives,
    additionalNotes: (profile.additionalNotes ?? '').trim(),
  };
  return sha256Hex(canonicalStringify(relevant));
}

export async function computeJobDescriptionFingerprint(
  jobPosting: string,
  additionalInstructions?: string
): Promise<string> {
  return sha256Hex(
    canonicalStringify({
      jobPosting: jobPosting.trim(),
      additionalInstructions: (additionalInstructions ?? '').trim(),
    })
  );
}

export async function computeTextFingerprint(text: string): Promise<string> {
  return sha256Hex(text.trim());
}

/**
 * Computes an operation-specific SHA-256 fingerprint over only the inputs
 * that genuinely affect the given AI operation, ignoring unrelated UI state
 * or metadata (status, URL, timestamps, provenance).
 */
export async function computeOperationDependencyFingerprint(params: {
  operationType: AiOperationType;
  application: ApplicationRecord;
  candidateProfileFingerprint: string;
  selectedCoverLetterVersion?: CoverLetterAlternativeKey;
  coverLetterText?: string;
  userInstruction?: string;
}): Promise<string> {
  const {
    operationType,
    application,
    candidateProfileFingerprint,
    selectedCoverLetterVersion,
    coverLetterText,
    userInstruction,
  } = params;

  const jobPosting = application.jobPosting.trim();
  const additionalInstructions = (application.additionalInstructions ?? '').trim();

  let payload: unknown;

  switch (operationType) {
    case 'analyze':
      payload = {
        operationType,
        jobPosting,
        additionalInstructions,
        candidateProfileFingerprint,
      };
      break;

    case 'match':
      payload = {
        operationType,
        jobPosting,
        jobAnalysis: application.jobAnalysis ?? null,
        candidateProfileFingerprint,
      };
      break;

    case 'generate':
      payload = {
        operationType,
        jobPosting,
        candidateProfileFingerprint,
        jobAnalysis: application.jobAnalysis ?? null,
        candidateMatch: application.candidateMatch ?? null,
        coverLetterLength: application.coverLetterOptions.length,
        coverLetterTone: application.coverLetterOptions.tone,
        customInstructions: (userInstruction ?? '').trim(),
      };
      break;

    case 'revise': {
      const activeVersion =
        selectedCoverLetterVersion ?? application.activeAlternative ?? 'versionA';
      const activeText =
        coverLetterText ??
        application.coverLetterAlternatives?.[activeVersion]?.coverLetter ??
        application.finalCoverLetter;
      const relevantHistory = application.revisionHistory.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
        targetVersion: m.targetVersion,
      }));
      payload = {
        operationType,
        jobPosting,
        candidateProfileFingerprint,
        jobAnalysis: application.jobAnalysis ?? null,
        candidateMatch: application.candidateMatch ?? null,
        activeVersion,
        coverLetterText: activeText.trim(),
        instruction: (userInstruction ?? '').trim(),
        conversationContext: relevantHistory,
      };
      break;
    }

    case 'evaluate': {
      const activeVersion =
        selectedCoverLetterVersion ?? application.activeAlternative ?? 'versionA';
      const activeText =
        coverLetterText ??
        application.coverLetterAlternatives?.[activeVersion]?.coverLetter ??
        application.finalCoverLetter;
      payload = {
        operationType,
        jobPosting,
        candidateProfileFingerprint,
        jobAnalysis: application.jobAnalysis ?? null,
        coverLetterText: activeText.trim(),
      };
      break;
    }

    case 'strategy':
      payload = {
        operationType,
        jobPosting,
        candidateProfileFingerprint,
        jobAnalysis: application.jobAnalysis ?? null,
        candidateMatch: application.candidateMatch ?? null,
      };
      break;
  }

  return sha256Hex(canonicalStringify(payload));
}

export interface AiOperationSnapshot {
  operationId: string;
  operationType: AiOperationType;
  generation: number;
  applicationId: string;
  applicationVersion: number;
  jobDescriptionFingerprint: string;
  candidateProfileRevision: number;
  candidateProfileFingerprint: string;
  operationInputFingerprint: string;
  selectedCoverLetterVersion?: CoverLetterAlternativeKey;
  coverLetterTextFingerprint?: string;
  userInstruction?: string;
  userInstructionFingerprint?: string;
  startedAt: string;
}

export async function createOperationSnapshot(params: {
  operationId: string;
  operationType: AiOperationType;
  generation: number;
  application: ApplicationRecord;
  profile: CandidateProfile;
  selectedCoverLetterVersion?: CoverLetterAlternativeKey;
  coverLetterText?: string;
  userInstruction?: string;
}): Promise<AiOperationSnapshot> {
  const [
    jobDescriptionFingerprint,
    candidateProfileFingerprint,
    coverLetterTextFingerprint,
    userInstructionFingerprint,
  ] = await Promise.all([
    computeJobDescriptionFingerprint(
      params.application.jobPosting,
      params.application.additionalInstructions
    ),
    computeProfileFingerprint(params.profile),
    params.coverLetterText !== undefined
      ? computeTextFingerprint(params.coverLetterText)
      : Promise.resolve(undefined),
    params.userInstruction !== undefined
      ? computeTextFingerprint(params.userInstruction)
      : Promise.resolve(undefined),
  ]);

  const operationInputFingerprint = await computeOperationDependencyFingerprint({
    operationType: params.operationType,
    application: params.application,
    candidateProfileFingerprint,
    selectedCoverLetterVersion: params.selectedCoverLetterVersion,
    coverLetterText: params.coverLetterText,
    userInstruction: params.userInstruction,
  });

  return {
    operationId: params.operationId,
    operationType: params.operationType,
    generation: params.generation,
    applicationId: params.application.id,
    applicationVersion: params.application.version ?? 1,
    jobDescriptionFingerprint,
    candidateProfileRevision: params.profile.profileRevision ?? 1,
    candidateProfileFingerprint,
    operationInputFingerprint,
    selectedCoverLetterVersion: params.selectedCoverLetterVersion,
    coverLetterTextFingerprint,
    userInstruction: params.userInstruction,
    userInstructionFingerprint,
    startedAt: new Date().toISOString(),
  };
}

export function buildProvenanceFromSnapshot(
  snapshot: AiOperationSnapshot,
  model?: string
): AiResultProvenance {
  return {
    candidateProfileRevision: snapshot.candidateProfileRevision,
    candidateProfileFingerprint: snapshot.candidateProfileFingerprint,
    jobDescriptionFingerprint: snapshot.jobDescriptionFingerprint,
    operationInputFingerprint: snapshot.operationInputFingerprint,
    applicationVersion: snapshot.applicationVersion,
    operationType: snapshot.operationType,
    generatedAt: new Date().toISOString(),
    model,
    freshnessStatus: 'Current',
    provenanceUnavailable: false,
  };
}
