import React, { useRef, useState } from 'react';
import {
  Download,
  FolderOpen,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ApplicationRecord, ApplicationStatus } from '../types';
import { ConfirmModal } from './ConfirmModal';

interface ApplicationHistoryViewProps {
  applications: ApplicationRecord[];
  onOpenApplication: (app: ApplicationRecord) => void;
  onUpdateStatus: (id: string, status: ApplicationStatus) => void;
  onDeleteApplication: (id: string) => void;
  onExportJson: () => void;
  onImportJson: (rawJson: string) => Promise<void>;
}

const ALL_STATUSES: Array<'All' | ApplicationStatus> = [
  'All',
  'Draft',
  'Ready to Apply',
  'Applied',
  'Interview',
  'Rejected',
  'Accepted',
];

const STATUS_BADGE: Record<ApplicationStatus, string> = {
  Draft: 'bg-slate-100 text-slate-700',
  'Ready to Apply': 'bg-sky-100 text-sky-800',
  Applied: 'bg-indigo-100 text-indigo-800',
  Interview: 'bg-amber-100 text-amber-800',
  Rejected: 'bg-rose-100 text-rose-800',
  Accepted: 'bg-emerald-100 text-emerald-800',
};

export const ApplicationHistoryView: React.FC<ApplicationHistoryViewProps> = ({
  applications,
  onOpenApplication,
  onUpdateStatus,
  onDeleteApplication,
  onExportJson,
  onImportJson,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ApplicationStatus>(
    'All'
  );
  const [pendingDelete, setPendingDelete] = useState<ApplicationRecord | null>(
    null
  );
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = applications.filter((app) => {
    const matchesStatus =
      statusFilter === 'All' || app.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      app.jobTitle.toLowerCase().includes(q) ||
      app.companyName.toLowerCase().includes(q) ||
      app.jobPosting.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      await onImportJson(text);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Failed to import JSON bundle.'
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Application History
          </h1>
          <p className="text-xs text-slate-500">
            Persisted locally in IndexedDB. Export or import your workspace
            bundle as JSON anytime.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" />
            Import JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>

      {importError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          {importError}
        </div>
      )}

      {/* Search & Status Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by job title, company, or keywords..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {ALL_STATUSES.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                statusFilter === status
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Applications List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          No matching applications found.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((app) => (
            <div
              key={app.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:flex-row lg:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    {app.jobTitle || 'Untitled Application'}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      STATUS_BADGE[app.status]
                    }`}
                  >
                    {app.status}
                  </span>
                  {app.candidateMatch && (
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      Match: {app.candidateMatch.relevanceScore}/100
                    </span>
                  )}
                  {app.evaluation && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      Audit: {app.evaluation.overallScore}/100
                    </span>
                  )}
                </div>

                <div className="mt-1 text-xs text-slate-500">
                  {app.companyName || 'Company not specified'} • Created{' '}
                  {new Date(app.createdAt).toLocaleDateString()} • Updated{' '}
                  {new Date(app.updatedAt).toLocaleString()}
                </div>

                {app.finalCoverLetter && (
                  <p className="mt-2 line-clamp-2 text-xs text-slate-600">
                    {app.finalCoverLetter}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={app.status}
                  onChange={(e) =>
                    onUpdateStatus(app.id, e.target.value as ApplicationStatus)
                  }
                  aria-label="Update application status"
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  {ALL_STATUSES.filter((s) => s !== 'All').map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => onOpenApplication(app)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Load
                </button>

                <button
                  type="button"
                  onClick={() => setPendingDelete(app)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  aria-label="Delete application"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete Application?"
        message={`Are you sure you want to permanently delete "${
          pendingDelete?.jobTitle || 'this application'
        }" from your local IndexedDB history?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (pendingDelete) onDeleteApplication(pendingDelete.id);
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
