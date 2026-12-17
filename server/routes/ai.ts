import { ThinkingLevel } from '@google/genai';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { createRateLimiter, redactSensitiveText } from '../middleware/security.js';
import {
  applicationStrategyPrompt,
  candidateMatchingPrompt,
  coverLetterEvaluationPrompt,
  coverLetterGenerationPrompt,
  coverLetterRevisionPrompt,
  jobAnalysisPrompt,
} from '../prompts/index.js';
import {
  candidateMatchGeminiSchema,
  candidateMatchZodSchema,
  coverLetterGenGeminiSchema,
  coverLetterGenZodSchema,
  coverLetterRevisionGeminiSchema,
  coverLetterRevisionZodSchema,
  evaluationGeminiSchema,
  evaluationZodSchema,
  jobAnalysisGeminiSchema,
  jobAnalysisZodSchema,
  strategyGeminiSchema,
  strategyZodSchema,
} from '../schemas/aiSchemas.js';
import {
  DEFAULT_GEMINI_MODEL,
  GeminiServiceError,
  SUPPORTED_GEMINI_MODELS,
  generateStructured,
} from '../services/geminiService.js';
import { reconcileCandidateMatchScore } from '../services/matchingMath.js';

export const aiRouter = Router();

const RATE_LIMIT_MAX = Math.max(5, Number(process.env.AI_RATE_LIMIT_MAX || 30));
const RATE_LIMIT_WINDOW_MS = Math.max(
  1000,
  Number(process.env.AI_RATE_LIMIT_WINDOW_MS || 60_000)
);

const aiRateLimiter = createRateLimiter({
  windowMs: RATE_LIMIT_WINDOW_MS,
  maxRequests: RATE_LIMIT_MAX,
});

aiRouter.use('/ai', aiRateLimiter);

const settingsRequestSchema = z
  .object({
    model: z.string().max(100).optional(),
    temperature: z.number().min(0).max(2).optional(),
    maxOutputTokens: z.number().min(256).max(65536).optional(),
    customApiKey: z.string().max(256).optional(),
  })
  .optional();

const proficiencyEnum = z.enum([
  'Not Assessed',
  'Beginner',
  'Basic',
  'Intermediate',
  'Advanced',
  'Expert',
]);

const skillItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  level: proficiencyEnum,
});

const projectOrAchievementSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  isPersonalLearning: z.boolean().optional(),
});

const candidateProfileSchema = z.object({
  schemaVersion: z.number().optional(),
  fullName: z.string(),
  location: z.string(),
  education: z.array(
    z.object({
      id: z.string(),
      degree: z.string(),
      institution: z.string(),
      graduationYear: z.string(),
      notes: z.string().optional(),
    })
  ),
  credentials: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      details: z.string(),
      datePassed: z.string().optional(),
    })
  ),
  employmentBackground: z.array(
    z.object({
      id: z.string(),
      organization: z.string(),
      assignment: z.string(),
      location: z.string(),
      period: z.string().optional(),
      responsibilities: z.array(z.string()),
    })
  ),
  skills: z.array(z.string()),
  technicalSkills: z.array(skillItemSchema).optional(),
  softwareProficiency: z.array(skillItemSchema).optional(),
  additionalTraining: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      provider: z.string(),
      details: z.string().optional(),
    })
  ),
  performanceMetrics: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      value: z.string(),
    })
  ),
  achievements: z.array(projectOrAchievementSchema).optional(),
  personalProjects: z.array(projectOrAchievementSchema).optional(),
  careerObjectives: z.array(z.string()),
  additionalNotes: z.string().optional(),
  profileRevision: z.number().optional(),
  profileFingerprint: z.string().optional(),
  updatedAt: z.string(),
});

export function attachRequestAbortController(
  req: Request,
  res: Response
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();

  const onDisconnect = () => {
    if (!res.writableEnded) {
      controller.abort(
        new GeminiServiceError(
          'Client disconnected before AI response completed.',
          499,
          'CLIENT_DISCONNECTED'
        )
      );
    }
  };

  req.on('aborted', onDisconnect);
  res.on('close', onDisconnect);

  return {
    signal: controller.signal,
    cleanup: () => {
      req.off('aborted', onDisconnect);
      res.off('close', onDisconnect);
    },
  };
}

function handleError(res: Response, err: unknown): void {
  if (res.writableEnded || res.headersSent) {
    return;
  }
  if (err instanceof GeminiServiceError) {
    res.status(err.statusCode).json({
      error: redactSensitiveText(err.message),
      code: err.code,
    });
    return;
  }
  const message =
    err instanceof Error
      ? redactSensitiveText(err.message)
      : 'An unexpected server error occurred.';
  res.status(500).json({ error: message, code: 'INTERNAL_SERVER_ERROR' });
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

aiRouter.get('/health', (_req: Request, res: Response) => {
  const envKey = process.env.GEMINI_API_KEY?.trim();
  const serverConfiguredKey = Boolean(
    envKey && envKey !== 'your_gemini_api_key_here'
  );
  res.json({
    status: 'ok',
    serverConfiguredKey,
    defaultModel: DEFAULT_GEMINI_MODEL,
    supportedModels: SUPPORTED_GEMINI_MODELS,
    rateLimitPerMinute: RATE_LIMIT_MAX,
    timestamp: new Date().toISOString(),
  });
});

// 1. Analyze Job Posting
const analyzeJobBodySchema = z.object({
  jobPosting: z
    .string()
    .trim()
    .min(30, 'Job posting must be at least 30 characters.')
    .max(25000, 'Job posting exceeds maximum length of 25,000 characters.'),
  settings: settingsRequestSchema,
});

aiRouter.post('/ai/analyze-job', async (req: Request, res: Response) => {
  const parsed = analyzeJobBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues.map((i) => i.message).join('; '),
      code: 'VALIDATION_ERROR',
    });
    return;
  }
  const { signal, cleanup } = attachRequestAbortController(req, res);
  try {
    const prompt = jobAnalysisPrompt(parsed.data.jobPosting);
    const result = await generateStructured({
      prompt,
      responseSchema: jobAnalysisGeminiSchema,
      zodSchema: jobAnalysisZodSchema,
      thinkingLevel: ThinkingLevel.LOW,
      settings: parsed.data.settings,
      abortSignal: signal,
    });
    if (!res.writableEnded) res.json(result);
  } catch (err) {
    handleError(res, err);
  } finally {
    cleanup();
  }
});

// 2. Match Candidate Profile to Job Analysis
const matchCandidateBodySchema = z.object({
  jobAnalysis: jobAnalysisZodSchema,
  candidateProfile: candidateProfileSchema,
  settings: settingsRequestSchema,
});

aiRouter.post('/ai/match-candidate', async (req: Request, res: Response) => {
  const parsed = matchCandidateBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; '),
      code: 'VALIDATION_ERROR',
    });
    return;
  }
  const { signal, cleanup } = attachRequestAbortController(req, res);
  try {
    const prompt = candidateMatchingPrompt(
      parsed.data.jobAnalysis,
      parsed.data.candidateProfile
    );
    const rawResult = await generateStructured({
      prompt,
      responseSchema: candidateMatchGeminiSchema,
      zodSchema: candidateMatchZodSchema,
      thinkingLevel: ThinkingLevel.LOW,
      settings: parsed.data.settings,
      abortSignal: signal,
    });
    const reconciled = reconcileCandidateMatchScore(rawResult);
    if (!res.writableEnded) res.json(reconciled);
  } catch (err) {
    handleError(res, err);
  } finally {
    cleanup();
  }
});

// 3. Generate 3 Cover Letter Alternatives + Instruction Compliance
const generateCoverLetterBodySchema = z.object({
  jobAnalysis: jobAnalysisZodSchema,
  candidateMatch: candidateMatchZodSchema,
  candidateProfile: candidateProfileSchema,
  options: z.object({
    length: z.enum(['Short', 'Standard', 'Detailed']),
    tone: z.enum([
      'Professional',
      'Friendly',
      'Conversational',
      'Confident',
      'Results-oriented',
    ]),
    customInstructions: z.string().max(1500).optional(),
  }),
  settings: settingsRequestSchema,
});

aiRouter.post('/ai/generate-cover-letter', async (req: Request, res: Response) => {
  const parsed = generateCoverLetterBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; '),
      code: 'VALIDATION_ERROR',
    });
    return;
  }
  const { signal, cleanup } = attachRequestAbortController(req, res);
  try {
    const prompt = coverLetterGenerationPrompt({
      jobAnalysis: parsed.data.jobAnalysis,
      candidateMatch: parsed.data.candidateMatch,
      profile: parsed.data.candidateProfile,
      length: parsed.data.options.length,
      tone: parsed.data.options.tone,
      customInstructions: parsed.data.options.customInstructions,
    });
    const result = await generateStructured({
      prompt,
      responseSchema: coverLetterGenGeminiSchema,
      zodSchema: coverLetterGenZodSchema,
      settings: parsed.data.settings,
      abortSignal: signal,
    });

    if (!res.writableEnded) res.json({
      ...result,
      versionA: {
        ...result.versionA,
        wordCount: countWords(result.versionA.coverLetter),
      },
      versionB: {
        ...result.versionB,
        wordCount: countWords(result.versionB.coverLetter),
      },
      versionC: {
        ...result.versionC,
        wordCount: countWords(result.versionC.coverLetter),
      },
    });
  } catch (err) {
    handleError(res, err);
  } finally {
    cleanup();
  }
});

// 4. Revise Cover Letter (Conversational Writing Assistant)
const reviseCoverLetterBodySchema = z.object({
  jobPosting: z.string().max(25000).optional(),
  jobAnalysis: jobAnalysisZodSchema,
  candidateMatch: candidateMatchZodSchema.nullable().optional(),
  candidateProfile: candidateProfileSchema,
  currentCoverLetter: z.string().trim().min(10, 'Current cover letter is required.'),
  instruction: z.string().trim().min(2, 'Revision instruction is required.').max(1500),
  conversationHistory: z
    .array(
      z.object({
        id: z.string(),
        role: z.enum(['user', 'assistant']),
        content: z.string(),
        timestamp: z.string(),
        summaryOfChanges: z.array(z.string()).optional(),
        targetVersion: z.enum(['versionA', 'versionB', 'versionC']).optional(),
      })
    )
    .default([]),
  settings: settingsRequestSchema,
});

aiRouter.post('/ai/revise-cover-letter', async (req: Request, res: Response) => {
  const parsed = reviseCoverLetterBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; '),
      code: 'VALIDATION_ERROR',
    });
    return;
  }
  const { signal, cleanup } = attachRequestAbortController(req, res);
  try {
    const prompt = coverLetterRevisionPrompt({
      jobPosting: parsed.data.jobPosting,
      jobAnalysis: parsed.data.jobAnalysis,
      candidateMatch: parsed.data.candidateMatch,
      profile: parsed.data.candidateProfile,
      currentCoverLetter: parsed.data.currentCoverLetter,
      instruction: parsed.data.instruction,
      conversationHistory: parsed.data.conversationHistory,
    });
    const result = await generateStructured({
      prompt,
      responseSchema: coverLetterRevisionGeminiSchema,
      zodSchema: coverLetterRevisionZodSchema,
      settings: parsed.data.settings,
      abortSignal: signal,
    });
    if (!res.writableEnded) res.json(result);
  } catch (err) {
    handleError(res, err);
  } finally {
    cleanup();
  }
});

// 5. Independent Cover Letter Quality & Factual Audit
const evaluateCoverLetterBodySchema = z.object({
  jobPosting: z.string().max(25000).optional(),
  jobAnalysis: jobAnalysisZodSchema,
  candidateProfile: candidateProfileSchema,
  coverLetter: z.string().trim().min(20, 'Cover letter must be at least 20 characters.'),
  settings: settingsRequestSchema,
});

aiRouter.post('/ai/evaluate-cover-letter', async (req: Request, res: Response) => {
  const parsed = evaluateCoverLetterBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; '),
      code: 'VALIDATION_ERROR',
    });
    return;
  }
  const { signal, cleanup } = attachRequestAbortController(req, res);
  try {
    const prompt = coverLetterEvaluationPrompt({
      jobPosting: parsed.data.jobPosting,
      jobAnalysis: parsed.data.jobAnalysis,
      profile: parsed.data.candidateProfile,
      coverLetter: parsed.data.coverLetter,
    });
    const result = await generateStructured({
      prompt,
      responseSchema: evaluationGeminiSchema,
      zodSchema: evaluationZodSchema,
      settings: parsed.data.settings,
      abortSignal: signal,
    });

    if (!res.writableEnded) res.json(enforceFactualAuditGuard(result));
  } catch (err) {
    handleError(res, err);
  } finally {
    cleanup();
  }
});

// 6. Application Strategy Advisor
const strategyBodySchema = z.object({
  jobAnalysis: jobAnalysisZodSchema,
  candidateMatch: candidateMatchZodSchema,
  candidateProfile: candidateProfileSchema,
  settings: settingsRequestSchema,
});

aiRouter.post('/ai/application-strategy', async (req: Request, res: Response) => {
  const parsed = strategyBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; '),
      code: 'VALIDATION_ERROR',
    });
    return;
  }
  const { signal, cleanup } = attachRequestAbortController(req, res);
  try {
    const prompt = applicationStrategyPrompt({
      jobAnalysis: parsed.data.jobAnalysis,
      candidateMatch: parsed.data.candidateMatch,
      profile: parsed.data.candidateProfile,
    });
    const result = await generateStructured({
      prompt,
      responseSchema: strategyGeminiSchema,
      zodSchema: strategyZodSchema,
      settings: parsed.data.settings,
      abortSignal: signal,
    });
    if (!res.writableEnded) res.json(result);
  } catch (err) {
    handleError(res, err);
  } finally {
    cleanup();
  }
});


export function enforceFactualAuditGuard(
  result: z.infer<typeof evaluationZodSchema>
): z.infer<typeof evaluationZodSchema> {
  const claims = result.claimVerifications ?? [];
  const hasMisleading = claims.some(
    (c) => c.verificationStatus === 'Potentially Misleading'
  );
  const hasUnsupportedClaim = claims.some(
    (c) => c.verificationStatus === 'Unsupported'
  );
  const hasUnsupportedFinding = (result.unsupportedClaims ?? []).length > 0;
  const hasPartial = claims.some(
    (c) => c.verificationStatus === 'Partially Supported'
  );
  const missingClaimAudit = claims.length === 0;
  const instructionFailure = result.dimensions.instructionCompliance.score < 70;

  let finalRecommendation = result.finalRecommendation;
  const extraNotices: string[] = [];

  if (hasMisleading) {
    finalRecommendation = 'Significant Revisions Recommended';
    extraNotices.push(
      'Potentially misleading factual claims were detected and must be corrected.'
    );
  } else if (hasUnsupportedClaim || hasUnsupportedFinding) {
    if (finalRecommendation === 'Ready for Human Review') {
      finalRecommendation = 'Needs Improvement';
    }
    extraNotices.push(
      'Unsupported claims were detected across factual verification or audit findings.'
    );
  } else if (missingClaimAudit && finalRecommendation === 'Ready for Human Review') {
    finalRecommendation = 'Needs Improvement';
    extraNotices.push(
      'Claim verification was incomplete; human verification is required before submission.'
    );
  }

  if (hasPartial) {
    extraNotices.push(
      'One or more claims are only Partially Supported — verify exact wording against your profile.'
    );
  }

  if (instructionFailure) {
    if (finalRecommendation === 'Ready for Human Review') {
      finalRecommendation = 'Needs Improvement';
    }
    extraNotices.push(
      'Application instruction compliance scored below 70 — review employer-specific instructions.'
    );
  }

  const baseNotice =
    result.reviewNotice?.trim() ||
    'Human review is required before submitting this application.';

  const combinedNotice =
    extraNotices.length > 0
      ? `${baseNotice} ${extraNotices.join(' ')}`
      : baseNotice;

  return {
    ...result,
    finalRecommendation,
    reviewNotice: combinedNotice,
  };
}
