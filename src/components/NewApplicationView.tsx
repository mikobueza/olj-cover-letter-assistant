import React from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  CloudOff,
  FileCheck2,
  Loader2,
  SearchCheck,
  Sparkles,
} from 'lucide-react';
import { SAMPLE_JOB_POSTINGS, type SampleJobPosting } from '../data/sampleJobs';
import type { ApplicationRecord, AppSection, SaveStatus } from '../types';

interface NewApplicationViewProps {
  application: ApplicationRecord;
  loadingAnalyze: boolean;
  saveStatus: SaveStatus;
  recoveredDraftNotice: boolean;
  onDismissRecoveredNotice: () => void;
  onChangeField: (
    field: 'jobPosting' | 'jobPostingUrl' | 'additionalInstructions',
    value: string
  ) => void;
  onSelectSampleJob: (sample: SampleJobPosting) => void;
  onAnalyzeJob: () => void;
  onStartBlank: () => void;
  onNavigate: (section: AppSection) => void;
}

const WORKFLOW_STEPS = [
  { num: 1, label: 'Paste Job Posting' },
  { num: 2, label: 'Analyze Job' },
  { num: 3, label: 'Review Match' },
  { num: 4, label: 'Generate 3 Drafts' },
  { num: 5, label: 'Refine with AI' },
  { num: 6, label: 'Factual Audit' },
  { num: 7, label: 'Copy / Export' },
];

export const NewApplicationView: React.FC<NewApplicationViewProps> = ({
  application,
  loadingAnalyze,
  saveStatus,
  recoveredDraftNotice,
  onDismissRecoveredNotice,
  onChangeField,
  onSelectSampleJob,
  onAnalyzeJob,
  onStartBlank,
  onNavigate,
}) => {
  const hasPosting = application.jobPosting.trim().length >= 30;
  const hasAnalysis = Boolean(
    application.jobAnalysis && application.candidateMatch
  );
  const hasLetter = Boolean(application.finalCoverLetter.trim());
  const hasEvaluation = Boolean(application.evaluation);

  const currentStep = hasEvaluation
    ? 7
    : hasLetter
      ? 5
      : hasAnalysis
        ? 3
        : hasPosting
          ? 2
          : 1;

  return (
    <div className="space-y-6">
      {recoveredDraftNotice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs text-indigo-900">
          <span>
            Restored your most recent unfinished draft from local IndexedDB
            storage.
          </span>
          <button
            type="button"
            onClick={onDismissRecoveredNotice}
            className="font-semibold text-indigo-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 7-Step Guided Workflow Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-lg font-bold text-slate-900">
                New Application Workflow
              </h1>
              {saveStatus === 'saving' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Saving...
                </span>
              )}
              {saveStatus === 'saved' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                  <CheckCircle2 className="h-3 w-3" />
                  Saved
                </span>
              )}
              {saveStatus === 'error' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-medium text-rose-700">
                  <CloudOff className="h-3 w-3" />
                  Save failed
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Changes autosave automatically to IndexedDB.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartBlank}
            className="self-start rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset / Start Fresh
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {WORKFLOW_STEPS.map((step) => {
            const done = step.num < currentStep;
            const active = step.num === currentStep;
            return (
              <div
                key={step.num}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                  done
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : active
                      ? 'border-indigo-300 bg-indigo-50 font-semibold text-indigo-800'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    done
                      ? 'bg-emerald-600 text-white'
                      : active
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {done ? <Check className="h-3 w-3" /> : step.num}
                </span>
                <span className="truncate">{step.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step 1 & 2: Paste Job Posting + Metadata + Sample Loader */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="job-url-input"
                className="block text-xs font-semibold text-slate-700"
              >
                Job Posting URL (Optional)
              </label>
              <input
                id="job-url-input"
                type="url"
                value={application.jobPostingUrl || ''}
                onChange={(e) => onChangeField('jobPostingUrl', e.target.value)}
                placeholder="https://www.onlinejobs.ph/jobseekers/job/..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="extra-instructions-input"
                className="block text-xs font-semibold text-slate-700"
              >
                Personal Notes / Target Angle (Optional)
              </label>
              <input
                id="extra-instructions-input"
                type="text"
                value={application.additionalInstructions || ''}
                onChange={(e) =>
                  onChangeField('additionalInstructions', e.target.value)
                }
                placeholder="e.g., Emphasize PHT/EST overlap & Excel validation"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="job-posting-input"
                className="text-sm font-semibold text-slate-900"
              >
                Step 1: Paste OnlineJobs.ph Job Posting
              </label>
              <span className="text-xs text-slate-400">
                {application.jobPosting.length} characters
              </span>
            </div>

            <textarea
              id="job-posting-input"
              value={application.jobPosting}
              onChange={(e) => onChangeField('jobPosting', e.target.value)}
              rows={13}
              placeholder="Paste the full OnlineJobs.ph job description here (title, responsibilities, requirements, salary, timezone, and any special instructions)..."
              className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-sm leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Pasted job text is treated as untrusted input and isolated from
              system instructions.
            </p>
            <button
              type="button"
              disabled={!hasPosting || loadingAnalyze}
              onClick={onAnalyzeJob}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-40"
            >
              {loadingAnalyze ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing & Matching...
                </>
              ) : (
                <>
                  <SearchCheck className="h-4 w-4" />
                  Step 2: Analyze Job
                </>
              )}
            </button>
          </div>
        </div>

        {/* Sample Postings & Quick Next Steps */}
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-semibold text-slate-900">
              Load Sample OLJ Posting
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Test distinct role categories immediately:
            </p>
            <div className="mt-3 space-y-2">
              {SAMPLE_JOB_POSTINGS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => onSelectSampleJob(sample)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs transition hover:border-indigo-300 hover:bg-indigo-50/50"
                >
                  <div className="font-semibold text-indigo-700">
                    {sample.category}
                  </div>
                  <div className="truncate text-slate-600">{sample.title}</div>
                </button>
              ))}
            </div>
          </div>

          {hasAnalysis && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
                <FileCheck2 className="h-4 w-4 text-emerald-600" />
                Analysis Ready ({application.candidateMatch?.relevanceScore}/100)
              </div>
              <p className="mt-1 text-xs text-emerald-800">
                {application.jobAnalysis?.jobTitle} —{' '}
                {application.jobAnalysis?.clientOrCompany}
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('job-analysis')}
                  className="inline-flex items-center justify-between rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 shadow-sm hover:bg-emerald-100/50"
                >
                  <span>Step 3: Review Job Analysis & Match</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('cover-letter-editor')}
                  className="inline-flex items-center justify-between rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    Steps 4–7: Cover Letter Studio
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
