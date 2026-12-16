import React, { useState } from 'react';
import { CheckCircle2, KeyRound, RefreshCw, Save, Settings } from 'lucide-react';
import type {
  AISettings,
  CoverLetterLength,
  CoverLetterTone,
  HealthStatus,
} from '../types';

interface AISettingsViewProps {
  settings: AISettings;
  health: HealthStatus | null;
  onSaveSettings: (settings: AISettings) => void;
  onRefreshHealth: () => void;
}

export const AISettingsView: React.FC<AISettingsViewProps> = ({
  settings,
  health,
  onSaveSettings,
  onRefreshHealth,
}) => {
  const [draft, setDraft] = useState<AISettings>(settings);
  const [saved, setSaved] = useState(false);

  const modelChoices = health?.supportedModels ?? [
    'gemini-4-hydrogen',
    'gemini-4-carbon',
    'gemini-4-neon',
    'gemini-2.5-flash',
    'gemini-2.5-pro',
    'gemini-2.5-flash-lite',
  ];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(draft);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings className="h-5 w-5 text-indigo-600" />
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                AI Model & Generation Settings
              </h1>
              <p className="text-xs text-slate-500">
                Configure the Gemini model, temperature, token limits, and
                default writing preferences.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRefreshHealth}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Check Server
          </button>
        </div>

        {/* Server Status Card */}
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">
              Backend API & Key Status
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                health?.serverConfiguredKey
                  ? 'bg-emerald-100 text-emerald-800'
                  : draft.customApiKey?.trim()
                    ? 'bg-sky-100 text-sky-800'
                    : 'bg-amber-100 text-amber-800'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {health?.serverConfiguredKey
                ? 'Server GEMINI_API_KEY Active'
                : draft.customApiKey?.trim()
                  ? 'Session Key Active (In-Memory Only)'
                  : 'No API Key Configured'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            All Gemini API calls go through the Express backend. Server-side{' '}
            <code className="rounded bg-slate-200 px-1">GEMINI_API_KEY</code> is
            preferred. Any session key entered below is kept in memory for the
            current browser session only—never saved to localStorage or exports.
          </p>
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Gemini Model
            </label>
            <select
              value={modelChoices.includes(draft.model) ? draft.model : '__custom__'}
              onChange={(e) => {
                if (e.target.value !== '__custom__') {
                  setDraft({ ...draft, model: e.target.value });
                }
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {modelChoices.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
              <option value="__custom__">Custom Model ID</option>
            </select>
            <input
              type="text"
              value={draft.model}
              onChange={(e) => setDraft({ ...draft, model: e.target.value })}
              placeholder="e.g., gemini-4-hydrogen"
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-700"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Temperature ({draft.temperature.toFixed(2)})
              </label>
              <input
                type="range"
                min={0}
                max={1.2}
                step={0.05}
                value={draft.temperature}
                onChange={(e) =>
                  setDraft({ ...draft, temperature: Number(e.target.value) })
                }
                className="mt-2 w-full accent-indigo-600"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Lower (0.2–0.4) keeps analysis & matching strict; higher (0.6+)
                increases writing variety.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Max Output Tokens
              </label>
              <input
                type="number"
                min={512}
                max={65536}
                step={256}
                value={draft.maxOutputTokens}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    maxOutputTokens: Number(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Default Cover Letter Length
              </label>
              <select
                value={draft.defaultLength}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    defaultLength: e.target.value as CoverLetterLength,
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Short">Short (90–120 words)</option>
                <option value="Standard">Standard (120–200 words)</option>
                <option value="Detailed">Detailed (200–280 words)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Default Tone
              </label>
              <select
                value={draft.defaultTone}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    defaultTone: e.target.value as CoverLetterTone,
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Professional">Professional</option>
                <option value="Friendly">Friendly</option>
                <option value="Conversational">Conversational</option>
                <option value="Confident">Confident</option>
                <option value="Results-oriented">Results-oriented</option>
              </select>
            </div>
          </div>

          {!health?.serverConfiguredKey && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                <KeyRound className="h-3.5 w-3.5" />
                Session-Only Gemini API Key (In-Memory Only)
              </label>
              <input
                type="password"
                autoComplete="off"
                value={draft.customApiKey || ''}
                onChange={(e) =>
                  setDraft({ ...draft, customApiKey: e.target.value })
                }
                placeholder="AIza... (kept in memory for this session only)"
                className="mt-2 w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-mono"
              />
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Save className="h-4 w-4" />
              {saved ? 'Settings Saved!' : 'Save AI Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
