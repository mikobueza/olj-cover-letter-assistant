import { Type, type Schema } from '@google/genai';
import { z } from 'zod';

// ============================================================================
// 1. Job Analysis Schemas
// ============================================================================

const instructionCategoryEnum = [
  'Cover Letter',
  'Separate Application Response',
  'Attachment or Formatting',
  'Suspicious or Irrelevant',
] as const;

export const jobAnalysisGeminiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    jobTitle: { type: Type.STRING },
    clientOrCompany: { type: Type.STRING },
    roleCategory: { type: Type.STRING },
    primaryResponsibilities: { type: Type.ARRAY, items: { type: Type.STRING } },
    mandatoryRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
    preferredQualifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    optionalQualifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    unclearRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
    requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
    requiredSoftware: { type: Type.ARRAY, items: { type: Type.STRING } },
    experienceRequirements: { type: Type.STRING },
    communicationExpectations: { type: Type.STRING },
    workingHoursAndTimezone: { type: Type.STRING },
    salaryOrCompensation: { type: Type.STRING },
    specialApplicationInstructions: { type: Type.ARRAY, items: { type: Type.STRING } },
    structuredInstructions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          instruction: { type: Type.STRING },
          category: { type: Type.STRING, enum: [...instructionCategoryEnum] },
          requiredInCoverLetter: { type: Type.BOOLEAN },
        },
        required: ['instruction', 'category', 'requiredInCoverLetter'],
      },
    },
    importantKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
    ambiguitiesOrRedFlags: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'jobTitle',
    'clientOrCompany',
    'roleCategory',
    'primaryResponsibilities',
    'mandatoryRequirements',
    'preferredQualifications',
    'optionalQualifications',
    'unclearRequirements',
    'requiredSkills',
    'requiredSoftware',
    'experienceRequirements',
    'communicationExpectations',
    'workingHoursAndTimezone',
    'salaryOrCompensation',
    'specialApplicationInstructions',
    'structuredInstructions',
    'importantKeywords',
    'ambiguitiesOrRedFlags',
  ],
};

export const jobAnalysisZodSchema = z.object({
  jobTitle: z.string().min(1),
  clientOrCompany: z.string(),
  roleCategory: z.string(),
  primaryResponsibilities: z.array(z.string()),
  mandatoryRequirements: z.array(z.string()),
  preferredQualifications: z.array(z.string()),
  optionalQualifications: z.array(z.string()),
  unclearRequirements: z.array(z.string()),
  requiredSkills: z.array(z.string()),
  requiredSoftware: z.array(z.string()),
  experienceRequirements: z.string(),
  communicationExpectations: z.string(),
  workingHoursAndTimezone: z.string(),
  salaryOrCompensation: z.string(),
  specialApplicationInstructions: z.array(z.string()),
  structuredInstructions: z.array(
    z.object({
      instruction: z.string(),
      category: z.enum(instructionCategoryEnum),
      requiredInCoverLetter: z.boolean(),
    })
  ),
  importantKeywords: z.array(z.string()),
  ambiguitiesOrRedFlags: z.array(z.string()),
});

// ============================================================================
// 2. Candidate Matching Schemas
// ============================================================================

const requirementCategoryEnum = [
  'Mandatory',
  'Preferred',
  'Optional',
  'Unclear',
] as const;

const evidenceEnum = [
  'Directly demonstrated experience',
  'Transferable experience',
  'Relevant education or training',
  'No established evidence',
  'Potential qualification gap',
] as const;

export const candidateMatchGeminiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    relevanceScore: { type: Type.INTEGER },
    scoreRationale: { type: Type.STRING },
    scoringBreakdown: {
      type: Type.OBJECT,
      properties: {
        mandatoryMatchPercent: { type: Type.INTEGER },
        preferredMatchPercent: { type: Type.INTEGER },
        optionalMatchPercent: { type: Type.INTEGER },
        mandatoryPenalty: { type: Type.INTEGER },
        evidenceConfidence: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
        criticalMissingRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
        calculationExplanation: { type: Type.STRING },
      },
      required: [
        'mandatoryMatchPercent',
        'preferredMatchPercent',
        'optionalMatchPercent',
        'mandatoryPenalty',
        'evidenceConfidence',
        'criticalMissingRequirements',
        'calculationExplanation',
      ],
    },
    requirementMatches: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          requirement: { type: Type.STRING },
          requirementType: { type: Type.STRING, enum: [...requirementCategoryEnum] },
          classification: { type: Type.STRING, enum: [...evidenceEnum] },
          evidenceFromProfile: { type: Type.STRING },
          explanation: { type: Type.STRING },
        },
        required: [
          'requirement',
          'requirementType',
          'classification',
          'evidenceFromProfile',
          'explanation',
        ],
      },
    },
    strongestMatchingQualifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    transferableSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
    missingQualifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    potentialConcerns: { type: Type.ARRAY, items: { type: Type.STRING } },
    recommendedPositioning: { type: Type.STRING },
    suggestedApplicationStrategy: { type: Type.STRING },
  },
  required: [
    'relevanceScore',
    'scoreRationale',
    'scoringBreakdown',
    'requirementMatches',
    'strongestMatchingQualifications',
    'transferableSkills',
    'missingQualifications',
    'potentialConcerns',
    'recommendedPositioning',
    'suggestedApplicationStrategy',
  ],
};

export const candidateMatchZodSchema = z.object({
  relevanceScore: z.number().min(0).max(100),
  scoreRationale: z.string(),
  scoringBreakdown: z.object({
    mandatoryMatchPercent: z.number().min(0).max(100),
    preferredMatchPercent: z.number().min(0).max(100),
    optionalMatchPercent: z.number().min(0).max(100),
    mandatoryPenalty: z.number().min(0).max(100),
    evidenceConfidence: z.enum(['High', 'Medium', 'Low']),
    criticalMissingRequirements: z.array(z.string()),
    calculationExplanation: z.string(),
  }),
  requirementMatches: z.array(
    z.object({
      requirement: z.string(),
      requirementType: z.enum(requirementCategoryEnum),
      classification: z.enum(evidenceEnum),
      evidenceFromProfile: z.string(),
      explanation: z.string(),
    })
  ),
  strongestMatchingQualifications: z.array(z.string()),
  transferableSkills: z.array(z.string()),
  missingQualifications: z.array(z.string()),
  potentialConcerns: z.array(z.string()),
  recommendedPositioning: z.string(),
  suggestedApplicationStrategy: z.string(),
});

// ============================================================================
// 3. Cover Letter Generation Schemas (3 Alternatives + Instruction Compliance)
// ============================================================================

const alternativeGeminiSchema = (key: 'versionA' | 'versionB' | 'versionC'): Schema => ({
  type: Type.OBJECT,
  properties: {
    key: { type: Type.STRING, enum: [key] },
    label: { type: Type.STRING },
    strategySummary: { type: Type.STRING },
    coverLetter: { type: Type.STRING },
    wordCount: { type: Type.INTEGER },
    selectedProfileHighlights: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'key',
    'label',
    'strategySummary',
    'coverLetter',
    'wordCount',
    'selectedProfileHighlights',
  ],
});

export const coverLetterGenGeminiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    versionA: alternativeGeminiSchema('versionA'),
    versionB: alternativeGeminiSchema('versionB'),
    versionC: alternativeGeminiSchema('versionC'),
    instructionCompliance: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          instruction: { type: Type.STRING },
          category: { type: Type.STRING, enum: [...instructionCategoryEnum] },
          satisfied: { type: Type.BOOLEAN },
          notes: { type: Type.STRING },
        },
        required: ['instruction', 'category', 'satisfied', 'notes'],
      },
    },
    tailoringRationale: { type: Type.STRING },
  },
  required: [
    'versionA',
    'versionB',
    'versionC',
    'instructionCompliance',
    'tailoringRationale',
  ],
};

const alternativeZodSchema = (key: 'versionA' | 'versionB' | 'versionC') =>
  z.object({
    key: z.literal(key),
    label: z.string(),
    strategySummary: z.string(),
    coverLetter: z.string().min(20),
    wordCount: z.number().int().nonnegative(),
    selectedProfileHighlights: z.array(z.string()),
  });

export const coverLetterGenZodSchema = z.object({
  versionA: alternativeZodSchema('versionA'),
  versionB: alternativeZodSchema('versionB'),
  versionC: alternativeZodSchema('versionC'),
  instructionCompliance: z.array(
    z.object({
      instruction: z.string(),
      category: z.enum(instructionCategoryEnum),
      satisfied: z.boolean(),
      notes: z.string(),
    })
  ),
  tailoringRationale: z.string(),
});

// ============================================================================
// 4. Cover Letter Revision Schemas
// ============================================================================

export const coverLetterRevisionGeminiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    revisedCoverLetter: { type: Type.STRING },
    summaryOfChanges: { type: Type.ARRAY, items: { type: Type.STRING } },
    assistantReply: { type: Type.STRING },
    preservedManualEdits: { type: Type.BOOLEAN },
  },
  required: [
    'revisedCoverLetter',
    'summaryOfChanges',
    'assistantReply',
    'preservedManualEdits',
  ],
};

export const coverLetterRevisionZodSchema = z.object({
  revisedCoverLetter: z.string().min(20),
  summaryOfChanges: z.array(z.string()),
  assistantReply: z.string(),
  preservedManualEdits: z.boolean(),
});

// ============================================================================
// 5. Independent Cover Letter Quality & Factual Audit Schemas
// ============================================================================

const dimensionGeminiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    score: { type: Type.INTEGER },
    feedback: { type: Type.STRING },
  },
  required: ['score', 'feedback'],
};

const claimStatusEnum = [
  'Verified',
  'Partially Supported',
  'Unsupported',
  'Potentially Misleading',
] as const;

const recommendationEnum = [
  'Ready for Human Review',
  'Needs Improvement',
  'Significant Revisions Recommended',
] as const;

export const evaluationGeminiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    dimensions: {
      type: Type.OBJECT,
      properties: {
        jobRelevance: dimensionGeminiSchema,
        personalization: dimensionGeminiSchema,
        professionalism: dimensionGeminiSchema,
        clarity: dimensionGeminiSchema,
        naturalness: dimensionGeminiSchema,
        conciseness: dimensionGeminiSchema,
        factualAccuracy: dimensionGeminiSchema,
        instructionCompliance: dimensionGeminiSchema,
      },
      required: [
        'jobRelevance',
        'personalization',
        'professionalism',
        'clarity',
        'naturalness',
        'conciseness',
        'factualAccuracy',
        'instructionCompliance',
      ],
    },
    overallScore: { type: Type.INTEGER },
    claimVerifications: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          claim: { type: Type.STRING },
          supportingEvidence: { type: Type.STRING },
          evidenceSource: { type: Type.STRING },
          verificationStatus: { type: Type.STRING, enum: [...claimStatusEnum] },
        },
        required: [
          'claim',
          'supportingEvidence',
          'evidenceSource',
          'verificationStatus',
        ],
      },
    },
    genericSentences: { type: Type.ARRAY, items: { type: Type.STRING } },
    repetitiveLanguage: { type: Type.ARRAY, items: { type: Type.STRING } },
    unnecessaryIntroSentences: { type: Type.ARRAY, items: { type: Type.STRING } },
    excessiveSelfPromotion: { type: Type.ARRAY, items: { type: Type.STRING } },
    unsupportedClaims: { type: Type.ARRAY, items: { type: Type.STRING } },
    missingJobRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
    weakConnections: { type: Type.ARRAY, items: { type: Type.STRING } },
    irrelevantQualifications: { type: Type.ARRAY, items: { type: Type.STRING } },
    opportunitiesToImprove: { type: Type.ARRAY, items: { type: Type.STRING } },
    actionableRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
    finalRecommendation: { type: Type.STRING, enum: [...recommendationEnum] },
    reviewNotice: { type: Type.STRING },
  },
  required: [
    'dimensions',
    'overallScore',
    'claimVerifications',
    'genericSentences',
    'repetitiveLanguage',
    'unnecessaryIntroSentences',
    'excessiveSelfPromotion',
    'unsupportedClaims',
    'missingJobRequirements',
    'weakConnections',
    'irrelevantQualifications',
    'opportunitiesToImprove',
    'actionableRecommendations',
    'finalRecommendation',
    'reviewNotice',
  ],
};

const dimensionZodSchema = z.object({
  score: z.number().min(0).max(100),
  feedback: z.string(),
});

export const evaluationZodSchema = z.object({
  dimensions: z.object({
    jobRelevance: dimensionZodSchema,
    personalization: dimensionZodSchema,
    professionalism: dimensionZodSchema,
    clarity: dimensionZodSchema,
    naturalness: dimensionZodSchema,
    conciseness: dimensionZodSchema,
    factualAccuracy: dimensionZodSchema,
    instructionCompliance: dimensionZodSchema,
  }),
  overallScore: z.number().min(0).max(100),
  claimVerifications: z.array(
    z.object({
      claim: z.string(),
      supportingEvidence: z.string(),
      evidenceSource: z.string(),
      verificationStatus: z.enum(claimStatusEnum),
    })
  ),
  genericSentences: z.array(z.string()),
  repetitiveLanguage: z.array(z.string()),
  unnecessaryIntroSentences: z.array(z.string()),
  excessiveSelfPromotion: z.array(z.string()),
  unsupportedClaims: z.array(z.string()),
  missingJobRequirements: z.array(z.string()),
  weakConnections: z.array(z.string()),
  irrelevantQualifications: z.array(z.string()),
  opportunitiesToImprove: z.array(z.string()),
  actionableRecommendations: z.array(z.string()),
  finalRecommendation: z.enum(recommendationEnum),
  reviewNotice: z.string(),
});

// ============================================================================
// 6. Application Strategy Advisor Schemas
// ============================================================================

const shouldApplyEnum = [
  'Yes — Strong Fit',
  'Yes — Worth Applying with Positioning',
  'Proceed with Caution',
  'Not Recommended',
] as const;

export const strategyGeminiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    shouldApply: { type: Type.STRING, enum: [...shouldApplyEnum] },
    honestAssessment: { type: Type.STRING },
    strongestAdvantages: { type: Type.ARRAY, items: { type: Type.STRING } },
    biggestDisadvantages: { type: Type.ARRAY, items: { type: Type.STRING } },
    difficultRequirements: { type: Type.ARRAY, items: { type: Type.STRING } },
    qualificationsToEmphasize: { type: Type.ARRAY, items: { type: Type.STRING } },
    addressingLackOfDirectExperience: { type: Type.STRING },
    mismatchesOrUnrealisticExpectations: { type: Type.ARRAY, items: { type: Type.STRING } },
    potentialInterviewQuestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          whyEmployerAsks: { type: Type.STRING },
          suggestedApproach: { type: Type.STRING },
        },
        required: ['question', 'whyEmployerAsks', 'suggestedApproach'],
      },
    },
    interviewPreparationChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'shouldApply',
    'honestAssessment',
    'strongestAdvantages',
    'biggestDisadvantages',
    'difficultRequirements',
    'qualificationsToEmphasize',
    'addressingLackOfDirectExperience',
    'mismatchesOrUnrealisticExpectations',
    'potentialInterviewQuestions',
    'interviewPreparationChecklist',
  ],
};

export const strategyZodSchema = z.object({
  shouldApply: z.enum(shouldApplyEnum),
  honestAssessment: z.string(),
  strongestAdvantages: z.array(z.string()),
  biggestDisadvantages: z.array(z.string()),
  difficultRequirements: z.array(z.string()),
  qualificationsToEmphasize: z.array(z.string()),
  addressingLackOfDirectExperience: z.string(),
  mismatchesOrUnrealisticExpectations: z.array(z.string()),
  potentialInterviewQuestions: z.array(
    z.object({
      question: z.string(),
      whyEmployerAsks: z.string(),
      suggestedApproach: z.string(),
    })
  ),
  interviewPreparationChecklist: z.array(z.string()),
});
