import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  CloudOff,
  Copy,
  Download,
  FileText,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  ApplicationRecord,
  ApplicationStatus,
  CandidateProfile,
  ClaimVerificationStatus,
  CoverLetterAlternativeKey,
  CoverLetterLength,
  CoverLetterTone,
  SaveStatus,
} from '../types';
import {
  copyTextToClipboard,
  downloadDocxFile,
  downloadTxtFile,
  sanitizeFilename,
} from '../utils/export';

interface CoverLetterEditorViewProps {
  application: ApplicationRecord;
  profile: CandidateProfile;
  loadingGenerate: boolean;
  loadingRevise: boolean;
  loadingEvaluate: boolean;
  saveStatus: SaveStatus;
  onUpdateOptions: (length: CoverLetterLength, tone: CoverLetterTone) => void;
  onGenerateCoverLetter: (customInstructions?: string) => void;
  onSelectAlternative: (key: CoverLetterAlternativeKey) => void;
  onChangeCoverLetter: (newText: string) => void;
  onUndoCoverLetter: () => void;
  onReviseCoverLetter: (instruction: string) => void;
  onEvaluateCoverLetter: () => void;
  onChangeStatus: (status: ApplicationStatus) => void;
  onGoToNewApplication: () => void;
}

const LENGTH_OPTIONS: CoverLetterLength[] = ['Short', 'Standard', 'Detailed'];
const TONE_OPTIONS: CoverLetterTone[] = [
  'Professional',
  'Friendly',
  'Conversational',
  'Confident',
  'Results-oriented',
];

const QUICK_REVISIONS = [
  'Make this sound more natural',
  'Make the introduction stronger',
  'Emphasize my Excel experience',
  'Shorten this paragraph',
  'Make my engineering background relevant',
  'Remove unsupported claims',
  'Address the client’s specific requirements',
  'Make it more conversational',
];

const STATUS_OPTIONS: ApplicationStatus[] = [
  'Draft',
  'Ready to Apply',
  'Applied',
  'Interview',
  'Rejected',
  'Accepted',
];

const ALTERNATIVE_TABS: Array<{ key: CoverLetterAlternativeKey; title: string }> = [
  { key: 'versionA', title: 'Version A: Best Overall' },
  { key: 'versionB', title: 'Version B: Short & Direct' },
  { key: 'versionC', title: 'Version C: Stronger Persuasion' },
];

const CLAIM_STATUS_BADGE: Record<ClaimVerificationStatus, string> = {
  Verified: 'bg-emerald-100 text-emerald-800',
  'Partially Supported': 'bg-sky-100 text-sky-800',
  Unsupported: 'bg-amber-100 text-amber-800',
  'Potentially Misleading': 'bg-rose-100 text-rose-800',
};

export const CoverLetterEditorView: React.FC<CoverLetterEditorViewProps> = ({
  application,
  profile,
  loadingGenerate,
  loadingRevise,
  loadingEvaluate,
  saveStatus,
  onUpdateOptions,
  onGenerateCoverLetter,
  onSelectAlternative,
  onChangeCoverLetter,
  onUndoCoverLetter,
  onReviseCoverLetter,
  onEvaluateCoverLetter,
  onChangeStatus,
  onGoToNewApplication,
}) => {
  const [instructionInput, setInstructionInput] = useState('');
  const [customGenInstructions, setCustomGenInstructions] = useState('');
  const [copied, setCopied] = useState(false);

  if (!application.jobAnalysis || !application.candidateMatch) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <FileText className="mx-auto h-10 w-10 text-slate-400" />
        <h2 className="mt-3 text-lg font-semibold text-slate-900">
          Analyze a Job Posting First
        </h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
          Start in New Application to paste a job posting and run AI analysis
          before generating and refining your cover letter.
        </p>
        <button
          type="button"
          onClick={onGoToNewApplication}
          className="mt-5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Go to New Application
        </button>
      </div>
    );
  }

  const activeKey: CoverLetterAlternativeKey =
    application.activeAlternative ?? 'versionA';
  const activeAlt = application.coverLetterAlternatives?.[activeKey];
  const coverProv = application.provenance?.coverLetter;
  const evalProv = application.provenance?.evaluation;
  const outdatedCover =
    coverProv && coverProv.freshnessStatus !== 'Current' ? coverProv : null;
  const outdatedEval =
    evalProv && evalProv.freshnessStatus !== 'Current' ? evalProv : null;
  const letterText = application.finalCoverLetter || '';
  const wordCount = letterText.trim()
    ? letterText.trim().split(/\s+/).filter(Boolean).length
    : 0;

  const canUndo = (application.coverLetterSnapshots ?? []).some(
    (s) => s.versionKey === activeKey
  );

  const handleCopy = async () => {
    if (!letterText.trim()) return;
    await copyTextToClipboard(letterText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!letterText.trim()) return;
    const base = sanitizeFilename(
      `${application.jobTitle}-${application.companyName}`
    );
    downloadTxtFile(`${base}-${activeKey}-cover-letter.txt`, letterText);
  };

  const handleDownloadDocx = async () => {
    if (!letterText.trim()) return;
    const base = sanitizeFilename(
      `${application.jobTitle}-${application.companyName}`
    );
    await downloadDocxFile({
      filename: `${base}-${activeKey}-cover-letter.docx`,
      jobTitle: application.jobTitle,
      companyName: application.companyName,
      candidateName: profile.fullName,
      coverLetter: letterText,
    });
  };

  const handleSendInstruction = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = instructionInput.trim();
    if (!trimmed || !letterText.trim() || loadingRevise) return;
    onReviseCoverLetter(trimmed);
    setInstructionInput('');
  };

  const evaluation = application.evaluation;

  return (
    <div className="space-y-6">
      {(outdatedCover || outdatedEval) && (
        <div className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">
                {(outdatedCover ?? outdatedEval)?.freshnessStatus}:{' '}
              </span>
              <span>
                {(outdatedCover ?? outdatedEval)?.invalidationReason ||
                  'Your candidate profile has changed since this cover letter was generated. Review or regenerate it to use your latest qualifications.'}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {outdatedCover && (
              <button
                type="button"
                disabled={loadingGenerate}
                onClick={() => onGenerateCoverLetter(customGenInstructions || undefined)}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {loadingGenerate ? 'Regenerating...' : 'Regenerate'}
              </button>
            )}
            {outdatedEval && (
              <button
                type="button"
                disabled={loadingEvaluate}
                onClick={onEvaluateCoverLetter}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
              >
                {loadingEvaluate ? 'Auditing...' : 'Re-evaluate'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Generation Controls & Export Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-lg font-bold text-slate-900">
                Cover Letter Studio — {application.jobTitle}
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
              {application.companyName} • Match Score:{' '}
              {application.candidateMatch.relevanceScore}/100
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={application.status}
              onChange={(e) =>
                onChangeStatus(e.target.value as ApplicationStatus)
              }
              aria-label="Application status"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  Status: {status}
                </option>
              ))}
            </select>

            <button
              type="button"
              disabled={!letterText.trim()}
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>

            <button
              type="button"
              disabled={!letterText.trim()}
              onClick={handleDownloadTxt}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              .TXT
            </button>

            <button
              type="button"
              disabled={!letterText.trim()}
              onClick={handleDownloadDocx}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              .DOCX
            </button>
          </div>
        </div>

        {/* Length, Tone, Generate 3 Alternatives */}
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600">
              Length (Version A)
            </label>
            <select
              value={application.coverLetterOptions.length}
              onChange={(e) =>
                onUpdateOptions(
                  e.target.value as CoverLetterLength,
                  application.coverLetterOptions.tone
                )
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              {LENGTH_OPTIONS.map((len) => (
                <option key={len} value={len}>
                  {len}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-slate-600">
              Tone
            </label>
            <select
              value={application.coverLetterOptions.tone}
              onChange={(e) =>
                onUpdateOptions(
                  application.coverLetterOptions.length,
                  e.target.value as CoverLetterTone
                )
              }
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              {TONE_OPTIONS.map((tone) => (
                <option key={tone} value={tone}>
                  {tone}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-medium text-slate-600">
              Optional Focus Instruction
            </label>
            <input
              type="text"
              value={customGenInstructions}
              onChange={(e) => setCustomGenInstructions(e.target.value)}
              placeholder="e.g., Mention UTC+8 overlap & Excel validation"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400"
            />
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              type="button"
              disabled={loadingGenerate}
              onClick={() => onGenerateCoverLetter(customGenInstructions)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              {loadingGenerate ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {application.coverLetterAlternatives
                    ? 'Generate 3 Drafts'
                    : 'Generate 3 Drafts'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 3 Alternatives Selector Tabs */}
      {application.coverLetterAlternatives && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {ALTERNATIVE_TABS.map((tab) => {
            const alt = application.coverLetterAlternatives?.[tab.key];
            const isActive = activeKey === tab.key;
            const isEdited =
              application.manuallyEditedAlternatives?.[tab.key] ?? false;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onSelectAlternative(tab.key)}
                className={`rounded-xl border p-4 text-left transition ${
                  isActive
                    ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/20'
                    : 'border-slate-200 bg-white hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    {tab.title}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {isEdited && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        Edited
                      </span>
                    )}
                    {alt && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        {alt.wordCount}w
                      </span>
                    )}
                  </div>
                </div>
                {alt && (
                  <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">
                    {alt.strategySummary}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Application Instruction Compliance Checklist */}
      {application.instructionCompliance &&
        application.instructionCompliance.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Application Instruction Compliance Checklist
            </h2>
            <div className="mt-2.5 grid grid-cols-1 gap-2 md:grid-cols-2">
              {application.instructionCompliance.map((item, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs ${
                    item.satisfied
                      ? 'border-emerald-200 bg-emerald-50/50 text-emerald-900'
                      : 'border-amber-200 bg-amber-50/50 text-amber-900'
                  }`}
                >
                  {item.satisfied ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  )}
                  <div>
                    <div className="font-semibold">
                      {item.instruction}{' '}
                      <span className="font-normal opacity-75">
                        ({item.category})
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] opacity-90">
                      {item.notes}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Editor + Conversational Assistant Split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Editable Cover Letter ({activeAlt?.label ?? 'Draft'})
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              {canUndo && (
                <button
                  type="button"
                  onClick={onUndoCoverLetter}
                  className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="h-3 w-3" />
                  Undo Revision
                </button>
              )}
              <span>{wordCount} words</span>
              <span>•</span>
              <span>{letterText.length} chars</span>
            </div>
          </div>

          <textarea
            value={letterText}
            onChange={(e) => onChangeCoverLetter(e.target.value)}
            rows={15}
            placeholder="Click 'Generate 3 Drafts' above to create three tailored alternatives, or write/edit directly here..."
            className="mt-3 w-full flex-1 rounded-xl border border-slate-200 bg-slate-50/40 p-4 text-sm leading-relaxed text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Manual edits are autosaved and preserved when switching or
              generating alternatives.
            </p>
            <button
              type="button"
              disabled={!letterText.trim() || loadingEvaluate}
              onClick={onEvaluateCoverLetter}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40"
            >
              {loadingEvaluate ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Running Independent Audit...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Run Independent Quality & Factual Audit
                </>
              )}
            </button>
          </div>
        </div>

        {/* Conversational AI Writing Assistant */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-5">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-semibold text-slate-900">
              AI Writing Assistant
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Refine the active cover letter with full context of the job posting,
            match results, and your edits.
          </p>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {QUICK_REVISIONS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={!letterText.trim() || loadingRevise}
                onClick={() => onReviseCoverLetter(chip)}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-40"
              >
                <Wand2 className="mr-1 inline h-3 w-3" />
                {chip}
              </button>
            ))}
          </div>

          <div className="mt-4 flex-1 space-y-3 overflow-y-auto rounded-xl border border-slate-100 bg-slate-50 p-3 min-h-[220px] max-h-[340px]">
            {application.revisionHistory.length === 0 ? (
              <div className="flex h-full items-center justify-center text-center text-xs text-slate-400">
                Your revision conversation will appear here.
              </div>
            ) : (
              application.revisionHistory.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-lg p-3 text-xs ${
                    msg.role === 'user'
                      ? 'ml-6 bg-indigo-600 text-white'
                      : 'mr-6 border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  <div>{msg.content}</div>
                  {msg.summaryOfChanges && msg.summaryOfChanges.length > 0 && (
                    <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-slate-500">
                      {msg.summaryOfChanges.map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSendInstruction} className="mt-3 flex gap-2">
            <input
              type="text"
              value={instructionInput}
              onChange={(e) => setInstructionInput(e.target.value)}
              disabled={!letterText.trim() || loadingRevise}
              placeholder="e.g., Shorten paragraph 2 and remove unsupported claims..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none disabled:bg-slate-100"
            />
            <button
              type="submit"
              disabled={
                !instructionInput.trim() || !letterText.trim() || loadingRevise
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              {loadingRevise ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Apply
            </button>
          </form>
        </div>
      </div>

      {/* Independent Quality & Factual Audit Results */}
      {evaluation && (
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Independent Quality & Factual Verification Audit
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {evaluation.reviewNotice}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-bold text-slate-900">
                Overall: {evaluation.overallScore}/100
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  evaluation.finalRecommendation === 'Ready for Human Review'
                    ? 'bg-emerald-100 text-emerald-800'
                    : evaluation.finalRecommendation === 'Needs Improvement'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                }`}
              >
                {evaluation.finalRecommendation}
              </span>
            </div>
          </div>

          {/* 8 Quality Dimensions */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {(
              [
                ['Job Relevance', evaluation.dimensions.jobRelevance],
                ['Personalization', evaluation.dimensions.personalization],
                ['Professionalism', evaluation.dimensions.professionalism],
                ['Clarity', evaluation.dimensions.clarity],
                ['Naturalness', evaluation.dimensions.naturalness],
                ['Conciseness', evaluation.dimensions.conciseness],
                ['Factual Accuracy', evaluation.dimensions.factualAccuracy],
                [
                  'Instruction Compliance',
                  evaluation.dimensions.instructionCompliance,
                ],
              ] as const
            ).map(([label, dim]) => (
              <div
                key={label}
                className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-slate-800">
                  <span>{label}</span>
                  <span>{dim.score}</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full ${
                      dim.score >= 80
                        ? 'bg-emerald-500'
                        : dim.score >= 60
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                    }`}
                    style={{ width: `${dim.score}%` }}
                  />
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-600">
                  {dim.feedback}
                </p>
              </div>
            ))}
          </div>

          {/* Factual Claim Verification Table */}
          {evaluation.claimVerifications?.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Factual Evidence Verification
              </h3>
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 font-semibold uppercase tracking-wider text-slate-500">
                      <th className="pb-2 pr-4">Claim in Cover Letter</th>
                      <th className="pb-2 pr-4">Status</th>
                      <th className="pb-2 pr-4">Evidence Source</th>
                      <th className="pb-2">Supporting Evidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {evaluation.claimVerifications.map((cv, idx) => (
                      <tr key={idx} className="align-top">
                        <td className="py-2.5 pr-4 font-medium text-slate-900">
                          {cv.claim}
                        </td>
                        <td className="py-2.5 pr-4">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              CLAIM_STATUS_BADGE[cv.verificationStatus]
                            }`}
                          >
                            {cv.verificationStatus}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 text-slate-600">
                          {cv.evidenceSource}
                        </td>
                        <td className="py-2.5 text-slate-600">
                          {cv.supportingEvidence}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Diagnostics & Actionable Recommendations */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-slate-200 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Detected Issues & Flags
              </h3>
              {[
                ['Unsupported Claims', evaluation.unsupportedClaims],
                ['Generic AI Expressions', evaluation.genericSentences],
                ['Missing Job Requirements', evaluation.missingJobRequirements],
                ['Weak Connections', evaluation.weakConnections],
                [
                  'Unnecessary Intro Sentences',
                  evaluation.unnecessaryIntroSentences,
                ],
                ['Excessive Self-Promotion', evaluation.excessiveSelfPromotion],
                ['Irrelevant Qualifications', evaluation.irrelevantQualifications],
                ['Repetitive Language', evaluation.repetitiveLanguage],
              ].map(([title, items]) =>
                (items as string[] | undefined)?.length ? (
                  <div key={title as string} className="text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-rose-700">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      {title}
                    </div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-700">
                      {(items as string[]).map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null
              )}
            </div>

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-indigo-800">
                Actionable Recommendations
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
                {evaluation.actionableRecommendations.map((rec, idx) => (
                  <li key={idx}>{rec}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
