import type {
  AISettings,
  ApplicationStrategy,
  CandidateMatch,
  CandidateProfile,
  CoverLetterGenerationResult,
  CoverLetterLength,
  CoverLetterRevisionResult,
  CoverLetterTone,
  EvaluationResult,
  HealthStatus,
  JobAnalysis,
  RevisionMessage,
} from '../types';

async function postJson<TResponse>(
  url: string,
  body: unknown,
  signal?: AbortSignal
): Promise<TResponse> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof (data as { error?: string }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new Error(msg);
  }
  return data as TResponse;
}

export async function fetchHealth(): Promise<HealthStatus> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error('Backend API server is unreachable.');
  }
  return res.json();
}

export function analyzeJobPosting(
  jobPosting: string,
  settings: AISettings,
  signal?: AbortSignal
): Promise<JobAnalysis> {
  return postJson<JobAnalysis>(
    '/api/ai/analyze-job',
    { jobPosting, settings },
    signal
  );
}

export function matchCandidateToJob(
  jobAnalysis: JobAnalysis,
  candidateProfile: CandidateProfile,
  settings: AISettings,
  signal?: AbortSignal
): Promise<CandidateMatch> {
  return postJson<CandidateMatch>(
    '/api/ai/match-candidate',
    {
      jobAnalysis,
      candidateProfile,
      settings,
    },
    signal
  );
}

export function generateCoverLetter(
  params: {
    jobAnalysis: JobAnalysis;
    candidateMatch: CandidateMatch;
    candidateProfile: CandidateProfile;
    options: {
      length: CoverLetterLength;
      tone: CoverLetterTone;
      customInstructions?: string;
    };
    settings: AISettings;
  },
  signal?: AbortSignal
): Promise<CoverLetterGenerationResult> {
  return postJson<CoverLetterGenerationResult>(
    '/api/ai/generate-cover-letter',
    params,
    signal
  );
}

export function reviseCoverLetter(
  params: {
    jobPosting?: string;
    jobAnalysis: JobAnalysis;
    candidateMatch?: CandidateMatch | null;
    candidateProfile: CandidateProfile;
    currentCoverLetter: string;
    instruction: string;
    conversationHistory: RevisionMessage[];
    settings: AISettings;
  },
  signal?: AbortSignal
): Promise<CoverLetterRevisionResult> {
  return postJson<CoverLetterRevisionResult>(
    '/api/ai/revise-cover-letter',
    params,
    signal
  );
}

export function evaluateCoverLetter(
  params: {
    jobPosting?: string;
    jobAnalysis: JobAnalysis;
    candidateProfile: CandidateProfile;
    coverLetter: string;
    settings: AISettings;
  },
  signal?: AbortSignal
): Promise<EvaluationResult> {
  return postJson<EvaluationResult>(
    '/api/ai/evaluate-cover-letter',
    params,
    signal
  );
}

export function getApplicationStrategy(
  params: {
    jobAnalysis: JobAnalysis;
    candidateMatch: CandidateMatch;
    candidateProfile: CandidateProfile;
    settings: AISettings;
  },
  signal?: AbortSignal
): Promise<ApplicationStrategy> {
  return postJson<ApplicationStrategy>(
    '/api/ai/application-strategy',
    params,
    signal
  );
}
