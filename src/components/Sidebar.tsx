import React from 'react';
import {
  Briefcase,
  FileEdit,
  History,
  LayoutDashboard,
  PlusCircle,
  SearchCheck,
  Settings,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type { AppSection, HealthStatus } from '../types';

interface SidebarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeJobTitle?: string;
  health: HealthStatus | null;
  hasCustomKey: boolean;
}

const NAV_ITEMS: Array<{
  id: AppSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new-application', label: 'New Application', icon: PlusCircle },
  { id: 'job-analysis', label: 'AI Job Analysis', icon: SearchCheck },
  { id: 'cover-letter-editor', label: 'Cover Letter Editor', icon: FileEdit },
  { id: 'application-history', label: 'Application History', icon: History },
  { id: 'candidate-profile', label: 'Candidate Profile', icon: UserCheck },
  { id: 'ai-settings', label: 'AI Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  mobileOpen,
  onCloseMobile,
  activeJobTitle,
  health,
  hasCustomKey,
}) => {
  const apiReady = Boolean(health?.serverConfiguredKey || hasCustomKey);

  const navContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 text-white shadow-sm">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-white">
              OLJ Assistant
            </div>
            <div className="text-[11px] text-slate-400">
              AI Career Studio
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {activeJobTitle && (
        <div className="mx-3 mt-4 rounded-lg border border-slate-800 bg-slate-800/60 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
            <Briefcase className="h-3 w-3" />
            Active Draft
          </div>
          <div className="mt-1 truncate text-xs font-medium text-slate-100">
            {activeJobTitle}
          </div>
        </div>
      )}

      <nav className="flex-1 space-y-1 px-3 py-4">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-4">
        <div className="rounded-lg bg-slate-800/80 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-300">Gemini Engine</span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                apiReady
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  apiReady ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              {apiReady ? 'Ready' : 'Key Needed'}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            {health
              ? `Server connected (${health.defaultModel})`
              : 'Connecting to API server...'}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{navContent}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 w-72 max-w-[85vw]">{navContent}</aside>
        </div>
      )}
    </>
  );
};
