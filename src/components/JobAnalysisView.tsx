import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  HelpCircle,
  Loader2,
  ShieldAlert,
  Sparkles,
  Target,
  Wrench,
} from 'lucide-react';
import type {
  ApplicationRecord,
  EvidenceClassification,
} from '../types';

interface JobAnalysisViewProps {
  application: ApplicationRecord;
  loadingStrategy: boolean;
  onRunStrategy: () => void;
  onProceedToCoverLetter: () => void;
  onGoToNewApplication: () => void;
}

const CLASSIFICATION_STYLES: Record<EvidenceClassification, string> = {
  'Directly demonstrated experience':
    'bg-emerald-50 text-emerald-700 border-emerald-200',
  'Transferable experience': 'bg-sky-50 text-sky-700 border-sky-200',
  'Relevant education or training':
    'bg-indigo-50 text-indigo-700 border-indigo-200',
  'No established evidence': 'bg-amber-50 text-amber-700 border-amber-200',
  'Potential qualification gap': 'bg-rose-50 text-rose-700 border-rose-200',
};

export const JobAnalysisView: React.FC<JobAnalysisViewProps> = ({
  application,
  loadingStrategy,
  onRunStrategy,
  onProceedToCoverLetter,
  onGoToNewApplication,
}) => {
  const { jobAnalysis, candidateMatch, strategy } = application;

  if (!jobAnalysis || !candidateMatch) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <Compass className="mx-auto h-10 w-10 text-slate-400" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">
          No Job Analysis Loaded Yet
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
          Paste an OnlineJobs.ph job posting in New Application and click Analyze
          Job to view structured requirements, evidence-based matching, and
          strategy.
        </p>
        <button
          type="button"
          onClick={onGoToNewApplication}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Go to New Application
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const scoreColor =
    candidateMatch.relevanceScore >= 75
      ? 'text-emerald-600'
      : candidateMatch.relevanceScore >= 55
        ? 'text-amber-600'
        : 'text-rose-600';

  const breakdown = candidateMatch.scoringBreakdown;
  const matchProv = application.provenance?.candidateMatch;
  const analysisProv = application.provenance?.jobAnalysis;
  const staleProv =
    matchProv?.freshnessStatus !== 'Current' && matchProv
      ? matchProv
      : analysisProv?.freshnessStatus !== 'Current' && analysisProv
        ? analysisProv
        : null;

  return (
    <div className="space-y-6">
      {staleProv && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">
                {staleProv.freshnessStatus}:{' '}
              </span>
              <span>
                {staleProv.invalidationReason ||
                  'Your candidate profile or job posting has changed since this analysis was generated.'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onGoToNewApplication}
            className="shrink-0 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Re-analyze Job
          </button>
        </div>
      )}

      {/* Top Summary Card */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
              {jobAnalysis.roleCategory}
            </span>
            <span className="text-xs text-slate-500">
              {jobAnalysis.clientOrCompany}
            </span>
            {breakdown && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                Evidence Confidence: {breakdown.evidenceConfidence}
              </span>
            )}
          </div>
          <h1 className="mt-2 text-xl font-bold text-slate-900">
            {jobAnalysis.jobTitle}
          </h1>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
            <span>
              <strong>Schedule:</strong> {jobAnalysis.workingHoursAndTimezone}
            </span>
            <span>
              <strong>Compensation:</strong> {jobAnalysis.salaryOrCompensation}
            </span>
            <span>
              <strong>Experience:</strong> {jobAnalysis.experienceRequirements}
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-center">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Weighted Match
            </div>
            <div className={`text-3xl font-bold ${scoreColor}`}>
              {candidateMatch.relevanceScore}
              <span className="text-sm font-normal text-slate-400">/100</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onProceedToCoverLetter}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Sparkles className="h-4 w-4" />
            Cover Letter Studio
          </button>
        </div>
      </div>

      {/* Weighted Scoring Breakdown */}
      {breakdown && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <h2 className="text-sm font-semibold text-slate-900">
              Transparent Weighted Scoring Breakdown
            </h2>
            <span className="text-xs text-slate-500">
              Mandatory 60% • Preferred 30% • Optional 10%
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                Mandatory Match (60%)
              </div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {breakdown.mandatoryMatchPercent}%
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                Preferred Match (30%)
              </div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {breakdown.preferredMatchPercent}%
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-[11px] font-medium text-slate-500">
                Optional Match (10%)
              </div>
              <div className="mt-1 text-lg font-bold text-slate-900">
                {breakdown.optionalMatchPercent}%
              </div>
            </div>
            <div className="rounded-lg bg-rose-50/70 p-3">
              <div className="text-[11px] font-medium text-rose-700">
                Critical Mandatory Penalty
              </div>
              <div className="mt-1 text-lg font-bold text-rose-700">
                -{breakdown.mandatoryPenalty} pts
              </div>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-600">
            {breakdown.calculationExplanation}
          </p>
        </div>
      )}

      {/* Critical Missing Mandatory Requirements Alert */}
      {breakdown && breakdown.criticalMissingRequirements.length > 0 && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <h3 className="text-sm font-semibold text-rose-900">
                Critical Missing / Unverified Mandatory Requirements
              </h3>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-rose-800">
                {breakdown.criticalMissingRequirements.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Structured Application Instructions & Ambiguities */}
      {((jobAnalysis.structuredInstructions &&
        jobAnalysis.structuredInstructions.length > 0) ||
        (jobAnalysis.ambiguitiesOrRedFlags &&
          jobAnalysis.ambiguitiesOrRedFlags.length > 0)) && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {jobAnalysis.structuredInstructions?.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-amber-900">
                    Extracted Application Instructions
                  </h3>
                  <ul className="mt-2 space-y-1.5 text-xs text-amber-900">
                    {jobAnalysis.structuredInstructions.map((si, idx) => (
                      <li key={idx} className="flex items-start justify-between gap-2">
                        <span>{si.instruction}</span>
                        <span className="shrink-0 rounded bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-300">
                          {si.category}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {jobAnalysis.ambiguitiesOrRedFlags?.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Ambiguities & Job Posting Flags
                  </h3>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-slate-600">
                    {jobAnalysis.ambiguitiesOrRedFlags.map((flag, idx) => (
                      <li key={idx}>{flag}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Structured Job Breakdown + Match Overview */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Extracted Job Requirements
          </h2>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Mandatory Requirements
            </h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
              {jobAnalysis.mandatoryRequirements.map((req, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-600" />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </div>

          {jobAnalysis.preferredQualifications.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Preferred Qualifications
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
                {jobAnalysis.preferredQualifications.map((pref, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                    <span>{pref}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {jobAnalysis.optionalQualifications?.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Optional Qualifications
              </h3>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-600">
                {jobAnalysis.optionalQualifications.map((opt, idx) => (
                  <li key={idx}>{opt}</li>
                ))}
              </ul>
            </div>
          )}

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Primary Responsibilities
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-600">
              {jobAnalysis.primaryResponsibilities.map((resp, idx) => (
                <li key={idx}>{resp}</li>
              ))}
            </ul>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Wrench className="h-3.5 w-3.5 text-indigo-600" />
                Required Software
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {jobAnalysis.requiredSoftware.length > 0 ? (
                  jobAnalysis.requiredSoftware.map((sw, idx) => (
                    <span
                      key={idx}
                      className="rounded bg-white px-2 py-0.5 text-xs text-slate-700 ring-1 ring-slate-200"
                    >
                      {sw}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500">None specified</span>
                )}
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Target className="h-3.5 w-3.5 text-indigo-600" />
                Employer Keywords
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {jobAnalysis.importantKeywords.map((kw, idx) => (
                  <span
                    key={idx}
                    className="rounded bg-indigo-50 px-2 py-0.5 text-xs text-indigo-700"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Candidate Matching Summary */}
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Candidate Match Assessment
          </h2>
          <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
            {candidateMatch.scoreRationale}
          </p>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Strongest Matching Qualifications
            </h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
              {candidateMatch.strongestMatchingQualifications.map((item, i) => (
                <li key={i} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              Transferable Skills
            </h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
              {candidateMatch.transferableSkills.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>

          {candidateMatch.missingQualifications.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                Unverified / Missing Qualifications
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-700">
                {candidateMatch.missingQualifications.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-lg border border-indigo-100 bg-indigo-50/70 p-3.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-indigo-800">
              Recommended Positioning
            </div>
            <p className="mt-1 text-sm text-indigo-950">
              {candidateMatch.recommendedPositioning}
            </p>
          </div>
        </div>
      </div>

      {/* Requirement-by-Requirement Evidence Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">
          Evidence-Based Requirement Matrix
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="pb-3 pr-4">Requirement</th>
                <th className="pb-3 pr-4">Category</th>
                <th className="pb-3 pr-4">Evidence Classification</th>
                <th className="pb-3">Supporting Profile Evidence</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {candidateMatch.requirementMatches.map((rm, idx) => (
                <tr key={idx} className="align-top">
                  <td className="py-3 pr-4 font-medium text-slate-900">
                    {rm.requirement}
                  </td>
                  <td className="py-3 pr-4">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {rm.requirementType}
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                        CLASSIFICATION_STYLES[rm.classification] ??
                        'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {rm.classification}
                    </span>
                  </td>
                  <td className="py-3 text-xs leading-relaxed text-slate-600">
                    <div className="font-medium text-slate-800">
                      {rm.evidenceFromProfile}
                    </div>
                    <div className="mt-0.5">{rm.explanation}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI Application Strategy Advisor */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              AI Application Strategy Advisor
            </h2>
            <p className="text-xs text-slate-500">
              Candid assessment of suitability, advantages, disadvantages,
              difficult requirements, and interview preparation.
            </p>
          </div>
          <button
            type="button"
            disabled={loadingStrategy}
            onClick={onRunStrategy}
            className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
          >
            {loadingStrategy ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Analyzing Strategy...
              </>
            ) : (
              <>
                <Compass className="h-3.5 w-3.5" />
                {strategy ? 'Refresh Strategy Advice' : 'Get Strategy Advice'}
              </>
            )}
          </button>
        </div>

        {strategy && (
          <div className="mt-5 space-y-5 border-t border-slate-100 pt-5">
            <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Is This Worth Applying For?
                </div>
                <div className="mt-1 text-base font-bold text-slate-900">
                  {strategy.shouldApply}
                </div>
              </div>
              <p className="max-w-2xl text-sm text-slate-700">
                {strategy.honestAssessment}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-slate-200 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Strongest Advantages & Qualifications to Emphasize
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
                  {(strategy.strongestAdvantages ?? strategy.qualificationsToEmphasize).map(
                    (q, i) => (
                      <li key={i}>{q}</li>
                    )
                  )}
                </ul>
              </div>

              <div className="rounded-lg border border-slate-200 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                  Biggest Disadvantages & Difficult Requirements
                </h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
                  {strategy.biggestDisadvantages.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                  {strategy.difficultRequirements?.map((dr, i) => (
                    <li key={`dr-${i}`} className="text-rose-700">
                      {dr}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {strategy.mismatchesOrUnrealisticExpectations?.length > 0 && (
              <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-rose-900">
                  Serious Mismatches or Unclear Expectations
                </h3>
                <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-rose-900">
                  {strategy.mismatchesOrUnrealisticExpectations.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-900">
                How to Address Lack of Direct Experience
              </h3>
              <p className="mt-1 text-sm text-amber-950">
                {strategy.addressingLackOfDirectExperience}
              </p>
            </div>

            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <HelpCircle className="h-4 w-4 text-indigo-600" />
                Likely Employer Interview Questions
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {strategy.potentialInterviewQuestions.map((iq, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5"
                  >
                    <div className="text-sm font-semibold text-slate-900">
                      "{iq.question}"
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      <strong>Why they ask:</strong> {iq.whyEmployerAsks}
                    </div>
                    <div className="mt-1.5 text-xs text-slate-700">
                      <strong>Suggested approach:</strong> {iq.suggestedApproach}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Pre-Interview Preparation Checklist
              </h3>
              <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {strategy.interviewPreparationChecklist.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
