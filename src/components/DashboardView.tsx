import React from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  CheckCircle2,
  Clock,
  FileText,
  PlusCircle,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { SAMPLE_JOB_POSTINGS, type SampleJobPosting } from '../data/sampleJobs';
import type {
  ApplicationRecord,
  AppSection,
  CandidateProfile,
} from '../types';

interface DashboardViewProps {
  profile: CandidateProfile;
  applications: ApplicationRecord[];
  onStartNew: () => void;
  onLoadSampleJob: (sample: SampleJobPosting) => void;
  onOpenApplication: (app: ApplicationRecord) => void;
  onNavigate: (section: AppSection) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  applications,
  onStartNew,
  onLoadSampleJob,
  onOpenApplication,
  onNavigate,
}) => {
  const totalApps = applications.length;
  const scoredApps = applications.filter((a) => a.candidateMatch !== null);
  const avgScore =
    scoredApps.length > 0
      ? Math.round(
          scoredApps.reduce(
            (sum, a) => sum + (a.candidateMatch?.relevanceScore ?? 0),
            0
          ) / scoredApps.length
        )
      : null;

  const readyOrApplied = applications.filter((a) =>
    ['Ready to Apply', 'Applied', 'Interview', 'Accepted'].includes(a.status)
  ).length;

  const interviews = applications.filter((a) => a.status === 'Interview').length;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-600 via-indigo-600 to-violet-600 p-6 text-white shadow-sm">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-indigo-50">
              <Sparkles className="h-3.5 w-3.5" />
              Powered by Google Gemini
            </div>
            <h1 className="mt-3 text-2xl font-bold tracking-tight">
              Welcome back, {profile.fullName.split(' ')[0]}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-indigo-100">
              Analyze OnlineJobs.ph postings, benchmark your verified qualifications
              honestly, and craft tailored cover letters without generic AI fluff.
            </p>
          </div>
          <button
            type="button"
            onClick={onStartNew}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
          >
            <PlusCircle className="h-4 w-4" />
            New Application
          </button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Saved Applications
            </span>
            <Briefcase className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{totalApps}</div>
          <p className="mt-1 text-xs text-slate-500">
            Stored locally in IndexedDB
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Avg. Relevance Score
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {avgScore !== null ? `${avgScore}/100` : '—'}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Across {scoredApps.length} analyzed job{scoredApps.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Ready / Submitted
            </span>
            <CheckCircle2 className="h-4 w-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {readyOrApplied}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {interviews} in interview stage
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Verified Profile
            </span>
            <Award className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">
            {profile.skills.length} Skills
          </div>
          <button
            type="button"
            onClick={() => onNavigate('candidate-profile')}
            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
          >
            Review or update profile
            <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent Applications */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">
              Recent Applications
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('application-history')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
            >
              View all
            </button>
          </div>

          {applications.length === 0 ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
              <FileText className="mx-auto h-8 w-8 text-slate-400" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                No applications saved yet
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Paste an OnlineJobs.ph job posting or load one of the 5 sample
                postings on the right to test the full AI workflow.
              </p>
              <button
                type="button"
                onClick={onStartNew}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                Start First Application
              </button>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {applications.slice(0, 5).map((app) => (
                <div
                  key={app.id}
                  className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900">
                      {app.jobTitle || 'Untitled Role'}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{app.companyName || 'Company not specified'}</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {new Date(app.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {app.candidateMatch && (
                      <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                        {app.candidateMatch.relevanceScore}% match
                      </span>
                    )}
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                      {app.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenApplication(app)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Open
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sample OnlineJobs.ph Test Postings */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Quick Test Postings
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Test how the AI tailors strategy and cover letters across 5 distinct
            OnlineJobs.ph categories:
          </p>
          <div className="mt-4 space-y-2.5">
            {SAMPLE_JOB_POSTINGS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onLoadSampleJob(sample)}
                className="group flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50/60 p-3 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40"
              >
                <div className="min-w-0 pr-2">
                  <div className="text-xs font-semibold text-indigo-700">
                    {sample.category}
                  </div>
                  <div className="mt-0.5 truncate text-xs text-slate-600">
                    {sample.company}
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
