export type AppSection =
  | 'dashboard'
  | 'new-application'
  | 'job-analysis'
  | 'cover-letter-editor'
  | 'application-history'
  | 'candidate-profile'
  | 'ai-settings';

export type ProficiencyLevel =
  | 'Not Assessed'
  | 'Beginner'
  | 'Basic'
  | 'Intermediate'
  | 'Advanced'
  | 'Expert';

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  graduationYear: string;
  notes?: string;
}

export interface CredentialItem {
  id: string;
  title: string;
  details: string;
  datePassed?: string;
}

export interface EmploymentItem {
  id: string;
  organization: string;
  assignment: string;
  location: string;
  period?: string;
  responsibilities: string[];
}

export interface TrainingItem {
  id: string;
  title: string;
  provider: string;
  details?: string;
}

export interface SkillItem {
  id: string;
  name: string;
  level: ProficiencyLevel;
}

export interface ProjectOrAchievementItem {
  id: string;
  title: string;
  description: string;
  isPersonalLearning?: boolean;
}

export interface PerformanceMetric {
  id: string;
  label: string;
  value: string;
}

export interface CandidateProfile {
  schemaVersion?: number;
  fullName: string;
  location: string;
  education: EducationItem[];
  credentials: CredentialItem[];
  employmentBackground: EmploymentItem[];
  /** Legacy flat skills array kept for backward compatibility */
  skills: string[];
  technicalSkills?: SkillItem[];
  softwareProficiency?: SkillItem[];
  additionalTraining: TrainingItem[];
  performanceMetrics: PerformanceMetric[];
  achievements?: ProjectOrAchievementItem[];
  personalProjects?: ProjectOrAchievementItem[];
  /** Target career opportunities only — NOT established employment experience */
  careerObjectives: string[];
  additionalNotes?: string;
  profileRevision?: number;
  profileFingerprint?: string;
  updatedAt: string;
}

export type ExtractedInstructionCategory =
  | 'Cover Letter'
  | 'Separate Application Response'
  | 'Attachment or Formatting'
  | 'Suspicious or Irrelevant';

export interface ExtractedApplicationInstruction {
  instruction: string;
  category: ExtractedInstructionCategory;
  requiredInCoverLetter: boolean;
}

export interface JobAnalysis {
  jobTitle: string;
  clientOrCompany: string;
  roleCategory: string;
  primaryResponsibilities: string[];
  mandatoryRequirements: string[];
  preferredQualifications: string[];
  optionalQualifications: string[];
  unclearRequirements: string[];
  requiredSkills: string[];
  requiredSoftware: string[];
  experienceRequirements: string;
  communicationExpectations: string;
  workingHoursAndTimezone: string;
  salaryOrCompensation: string;
  specialApplicationInstructions: string[];
  structuredInstructions: ExtractedApplicationInstruction[];
  importantKeywords: string[];
  ambiguitiesOrRedFlags: string[];
}

export type RequirementCategory =
  | 'Mandatory'
  | 'Preferred'
  | 'Optional'
  | 'Unclear';

export type EvidenceClassification =
  | 'Directly demonstrated experience'
  | 'Transferable experience'
  | 'Relevant education or training'
  | 'No established evidence'
  | 'Potential qualification gap';

export interface RequirementMatch {
  requirement: string;
  requirementType: RequirementCategory;
  classification: EvidenceClassification;
  evidenceFromProfile: string;
  explanation: string;
}

export interface ScoringBreakdown {
  mandatoryMatchPercent: number;
  preferredMatchPercent: number;
  optionalMatchPercent: number;
  mandatoryPenalty: number;
  evidenceConfidence: 'High' | 'Medium' | 'Low';
  criticalMissingRequirements: string[];
  calculationExplanation: string;
}

export interface CandidateMatch {
  relevanceScore: number;
  scoreRationale: string;
  scoringBreakdown: ScoringBreakdown;
  requirementMatches: RequirementMatch[];
  strongestMatchingQualifications: string[];
  transferableSkills: string[];
  missingQualifications: string[];
  potentialConcerns: string[];
  recommendedPositioning: string;
  suggestedApplicationStrategy: string;
}

export type CoverLetterLength = 'Short' | 'Standard' | 'Detailed';

export type CoverLetterTone =
  | 'Professional'
  | 'Friendly'
  | 'Conversational'
  | 'Confident'
  | 'Results-oriented';

export type CoverLetterAlternativeKey = 'versionA' | 'versionB' | 'versionC';

export interface CoverLetterAlternative {
  key: CoverLetterAlternativeKey;
  label: string;
  strategySummary: string;
  coverLetter: string;
  wordCount: number;
  selectedProfileHighlights: string[];
}

export interface InstructionComplianceItem {
  instruction: string;
  category: ExtractedInstructionCategory;
  satisfied: boolean;
  notes: string;
}

export interface CoverLetterGenerationResult {
  versionA: CoverLetterAlternative;
  versionB: CoverLetterAlternative;
  versionC: CoverLetterAlternative;
  instructionCompliance: InstructionComplianceItem[];
  tailoringRationale: string;
}

export interface RevisionMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  summaryOfChanges?: string[];
  targetVersion?: CoverLetterAlternativeKey;
}

export interface CoverLetterRevisionResult {
  revisedCoverLetter: string;
  summaryOfChanges: string[];
  assistantReply: string;
  preservedManualEdits: boolean;
}

export interface EvaluationDimension {
  score: number;
  feedback: string;
}

export type ClaimVerificationStatus =
  | 'Verified'
  | 'Partially Supported'
  | 'Unsupported'
  | 'Potentially Misleading';

export interface ClaimVerificationItem {
  claim: string;
  supportingEvidence: string;
  evidenceSource: string;
  verificationStatus: ClaimVerificationStatus;
}

export type FinalAIRecommendation =
  | 'Ready for Human Review'
  | 'Needs Improvement'
  | 'Significant Revisions Recommended';

export interface EvaluationResult {
  dimensions: {
    jobRelevance: EvaluationDimension;
    personalization: EvaluationDimension;
    professionalism: EvaluationDimension;
    clarity: EvaluationDimension;
    naturalness: EvaluationDimension;
    conciseness: EvaluationDimension;
    factualAccuracy: EvaluationDimension;
    instructionCompliance: EvaluationDimension;
  };
  overallScore: number;
  claimVerifications: ClaimVerificationItem[];
  genericSentences: string[];
  repetitiveLanguage: string[];
  unnecessaryIntroSentences: string[];
  excessiveSelfPromotion: string[];
  unsupportedClaims: string[];
  missingJobRequirements: string[];
  weakConnections: string[];
  irrelevantQualifications: string[];
  opportunitiesToImprove: string[];
  actionableRecommendations: string[];
  finalRecommendation: FinalAIRecommendation;
  reviewNotice: string;
}

export interface InterviewQuestionPrep {
  question: string;
  whyEmployerAsks: string;
  suggestedApproach: string;
}

export interface ApplicationStrategy {
  shouldApply:
    | 'Yes — Strong Fit'
    | 'Yes — Worth Applying with Positioning'
    | 'Proceed with Caution'
    | 'Not Recommended';
  honestAssessment: string;
  strongestAdvantages: string[];
  biggestDisadvantages: string[];
  difficultRequirements: string[];
  qualificationsToEmphasize: string[];
  addressingLackOfDirectExperience: string;
  mismatchesOrUnrealisticExpectations: string[];
  potentialInterviewQuestions: InterviewQuestionPrep[];
  interviewPreparationChecklist: string[];
}

export type ApplicationStatus =
  | 'Draft'
  | 'Ready to Apply'
  | 'Applied'
  | 'Interview'
  | 'Rejected'
  | 'Accepted';

export interface CoverLetterSnapshot {
  id: string;
  versionKey: CoverLetterAlternativeKey;
  text: string;
  savedAt: string;
  reason: string;
}

export interface ApplicationRecord {
  schemaVersion?: number;
  version?: number;
  id: string;
  jobTitle: string;
  companyName: string;
  jobPostingUrl?: string;
  additionalInstructions?: string;
  jobPosting: string;
  jobAnalysis: JobAnalysis | null;
  candidateMatch: CandidateMatch | null;
  generatedCoverLetter: string;
  finalCoverLetter: string;
  coverLetterAlternatives?: Partial<Record<CoverLetterAlternativeKey, CoverLetterAlternative>>;
  activeAlternative?: CoverLetterAlternativeKey;
  manuallyEditedAlternatives?: Partial<Record<CoverLetterAlternativeKey, boolean>>;
  instructionCompliance?: InstructionComplianceItem[];
  coverLetterSnapshots?: CoverLetterSnapshot[];
  coverLetterOptions: {
    length: CoverLetterLength;
    tone: CoverLetterTone;
  };
  revisionHistory: RevisionMessage[];
  evaluation: EvaluationResult | null;
  strategy: ApplicationStrategy | null;
  provenance?: AiArtifactProvenanceMap;
  status: ApplicationStatus;
  createdAt: string;
  updatedAt: string;
}

export type AiOperationType =
  | 'analyze'
  | 'match'
  | 'generate'
  | 'revise'
  | 'evaluate'
  | 'strategy';

export type ResultFreshnessStatus = 'Current' | 'Outdated' | 'Needs Review';

export interface AiResultProvenance {
  candidateProfileRevision?: number;
  candidateProfileFingerprint?: string;
  jobDescriptionFingerprint?: string;
  operationInputFingerprint?: string;
  applicationVersion?: number;
  operationType: AiOperationType;
  generatedAt: string;
  model?: string;
  freshnessStatus: ResultFreshnessStatus;
  provenanceUnavailable?: boolean;
  invalidationReason?: string;
}

export interface AiArtifactProvenanceMap {
  jobAnalysis?: AiResultProvenance;
  candidateMatch?: AiResultProvenance;
  coverLetter?: AiResultProvenance;
  evaluation?: AiResultProvenance;
  strategy?: AiResultProvenance;
}

export interface AISettings {
  model: string;
  temperature: number;
  maxOutputTokens: number;
  defaultLength: CoverLetterLength;
  defaultTone: CoverLetterTone;
  /** Session-only in-memory API key — never persisted to localStorage or exports */
  customApiKey?: string;
}

export interface HealthStatus {
  status: 'ok';
  serverConfiguredKey: boolean;
  defaultModel: string;
  supportedModels: string[];
  rateLimitPerMinute: number;
  timestamp: string;
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';
