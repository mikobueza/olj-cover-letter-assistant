import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { CandidateProfile, ProficiencyLevel } from '../types';
import { ConfirmModal } from './ConfirmModal';

interface CandidateProfileViewProps {
  profile: CandidateProfile;
  onSaveProfile: (updated: CandidateProfile) => Promise<void>;
  onResetProfile: () => Promise<void>;
  onExportJson: () => void;
}

const PROFICIENCY_LEVELS: ProficiencyLevel[] = [
  'Not Assessed',
  'Beginner',
  'Basic',
  'Intermediate',
  'Advanced',
  'Expert',
];

export const CandidateProfileView: React.FC<CandidateProfileViewProps> = ({
  profile,
  onSaveProfile,
  onResetProfile,
  onExportJson,
}) => {
  const [draft, setDraft] = useState<CandidateProfile>(profile);
  const lastSyncedAt = useRef(profile.updatedAt);
  // Re-sync the draft when the saved profile changes (save, reset, import)
  // without remounting, so the "Saved!" confirmation state survives.
  useEffect(() => {
    if (lastSyncedAt.current !== profile.updatedAt) {
      lastSyncedAt.current = profile.updatedAt;
      setDraft(profile);
    }
  }, [profile]);
  const [newTechSkill, setNewTechSkill] = useState('');
  const [newTechLevel, setNewTechLevel] =
    useState<ProficiencyLevel>('Not Assessed');
  const [newSoftware, setNewSoftware] = useState('');
  const [newSoftwareLevel, setNewSoftwareLevel] =
    useState<ProficiencyLevel>('Not Assessed');
  const [newObjective, setNewObjective] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const mergedSkills = Array.from(
        new Set([
          ...(draft.technicalSkills ?? []).map((s) => s.name),
          ...(draft.softwareProficiency ?? []).map((s) => s.name),
        ])
      ).filter(Boolean);
      await onSaveProfile({
        ...draft,
        skills: mergedSkills.length > 0 ? mergedSkills : draft.skills,
      });
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 2500);
    } catch {
      // Error surfaced by App-level error banner
    } finally {
      setSaving(false);
    }
  };

  const addTechnicalSkill = () => {
    const name = newTechSkill.trim();
    if (!name) return;
    setDraft((prev) => ({
      ...prev,
      technicalSkills: [
        ...(prev.technicalSkills ?? []),
        { id: `ts-${Date.now()}`, name, level: newTechLevel },
      ],
    }));
    setNewTechSkill('');
  };

  const addSoftware = () => {
    const name = newSoftware.trim();
    if (!name) return;
    setDraft((prev) => ({
      ...prev,
      softwareProficiency: [
        ...(prev.softwareProficiency ?? []),
        { id: `sw-${Date.now()}`, name, level: newSoftwareLevel },
      ],
    }));
    setNewSoftware('');
  };

  const addObjective = () => {
    const o = newObjective.trim();
    if (!o) return;
    setDraft((prev) => ({
      ...prev,
      careerObjectives: [...prev.careerObjectives, o],
    }));
    setNewObjective('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-indigo-600" />
            <h1 className="text-lg font-bold text-slate-900">
              Candidate Profile & Persistent Memory
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Preloaded with your verified credentials. All AI operations read the
            latest saved profile automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : savedMsg ? 'Saved!' : 'Save Profile'}
          </button>
        </div>
      </div>

      {/* Basic Info */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Full Name
          </label>
          <input
            type="text"
            value={draft.fullName}
            onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Location & Timezone
          </label>
          <input
            type="text"
            value={draft.location}
            onChange={(e) => setDraft({ ...draft, location: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Education & Credentials */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Education</h2>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  education: [
                    ...prev.education,
                    {
                      id: `edu-${Date.now()}`,
                      degree: '',
                      institution: '',
                      graduationYear: '',
                    },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {draft.education.map((edu, idx) => (
              <div
                key={edu.id}
                className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3"
              >
                <div className="flex justify-between gap-2">
                  <input
                    type="text"
                    placeholder="Degree"
                    value={edu.degree}
                    onChange={(e) => {
                      const next = [...draft.education];
                      next[idx] = { ...edu, degree: e.target.value };
                      setDraft({ ...draft, education: next });
                    }}
                    className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        education: draft.education.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Remove education"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Institution"
                    value={edu.institution}
                    onChange={(e) => {
                      const next = [...draft.education];
                      next[idx] = { ...edu, institution: e.target.value };
                      setDraft({ ...draft, education: next });
                    }}
                    className="col-span-2 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Year"
                    value={edu.graduationYear}
                    onChange={(e) => {
                      const next = [...draft.education];
                      next[idx] = { ...edu, graduationYear: e.target.value };
                      setDraft({ ...draft, education: next });
                    }}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Professional Credentials */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Certifications & Licenses
            </h2>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  credentials: [
                    ...prev.credentials,
                    {
                      id: `cred-${Date.now()}`,
                      title: '',
                      details: '',
                      datePassed: '',
                    },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
          <div className="mt-3 space-y-3">
            {draft.credentials.map((cred, idx) => (
              <div
                key={cred.id}
                className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3"
              >
                <div className="flex justify-between gap-2">
                  <input
                    type="text"
                    placeholder="Credential Title"
                    value={cred.title}
                    onChange={(e) => {
                      const next = [...draft.credentials];
                      next[idx] = { ...cred, title: e.target.value };
                      setDraft({ ...draft, credentials: next });
                    }}
                    className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        credentials: draft.credentials.filter(
                          (_, i) => i !== idx
                        ),
                      })
                    }
                    className="text-slate-400 hover:text-rose-600"
                    aria-label="Remove credential"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Details"
                    value={cred.details}
                    onChange={(e) => {
                      const next = [...draft.credentials];
                      next[idx] = { ...cred, details: e.target.value };
                      setDraft({ ...draft, credentials: next });
                    }}
                    className="col-span-2 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Date"
                    value={cred.datePassed || ''}
                    onChange={(e) => {
                      const next = [...draft.credentials];
                      next[idx] = { ...cred, datePassed: e.target.value };
                      setDraft({ ...draft, credentials: next });
                    }}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Employment Background */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Verified Employment Experience
            </h2>
            <p className="text-[11px] text-slate-500">
              Formal employment history (distinct from personal learning &
              projects).
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                employmentBackground: [
                  ...prev.employmentBackground,
                  {
                    id: `emp-${Date.now()}`,
                    organization: '',
                    assignment: '',
                    location: '',
                    responsibilities: [''],
                  },
                ],
              }))
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Experience
          </button>
        </div>

        <div className="mt-3 space-y-4">
          {draft.employmentBackground.map((emp, idx) => (
            <div
              key={emp.id}
              className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/50 p-4"
            >
              <div className="flex justify-between gap-2">
                <div className="grid flex-1 grid-cols-1 gap-2 md:grid-cols-3">
                  <input
                    type="text"
                    placeholder="Organization"
                    value={emp.organization}
                    onChange={(e) => {
                      const next = [...draft.employmentBackground];
                      next[idx] = { ...emp, organization: e.target.value };
                      setDraft({ ...draft, employmentBackground: next });
                    }}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                  />
                  <input
                    type="text"
                    placeholder="Assignment / Section"
                    value={emp.assignment}
                    onChange={(e) => {
                      const next = [...draft.employmentBackground];
                      next[idx] = { ...emp, assignment: e.target.value };
                      setDraft({ ...draft, employmentBackground: next });
                    }}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Location"
                    value={emp.location}
                    onChange={(e) => {
                      const next = [...draft.employmentBackground];
                      next[idx] = { ...emp, location: e.target.value };
                      setDraft({ ...draft, employmentBackground: next });
                    }}
                    className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      employmentBackground: draft.employmentBackground.filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  className="text-slate-400 hover:text-rose-600"
                  aria-label="Remove employment"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Responsibilities (one per line)
                </label>
                <textarea
                  rows={4}
                  value={emp.responsibilities.join('\n')}
                  onChange={(e) => {
                    const next = [...draft.employmentBackground];
                    next[idx] = {
                      ...emp,
                      responsibilities: e.target.value.split('\n'),
                    };
                    setDraft({ ...draft, employmentBackground: next });
                  }}
                  className="mt-1 w-full rounded border border-slate-300 bg-white p-2.5 text-xs leading-relaxed"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Technical Skills & Software Proficiency with Levels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">
            Technical Skills (with Proficiency)
          </h2>
          <div className="mt-3 space-y-2">
            {(draft.technicalSkills ?? []).map((skill, idx) => (
              <div key={skill.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={skill.name}
                  onChange={(e) => {
                    const next = [...(draft.technicalSkills ?? [])];
                    next[idx] = { ...skill, name: e.target.value };
                    setDraft({ ...draft, technicalSkills: next });
                  }}
                  className="flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <select
                  value={skill.level}
                  onChange={(e) => {
                    const next = [...(draft.technicalSkills ?? [])];
                    next[idx] = {
                      ...skill,
                      level: e.target.value as ProficiencyLevel,
                    };
                    setDraft({ ...draft, technicalSkills: next });
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                >
                  {PROFICIENCY_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      technicalSkills: (draft.technicalSkills ?? []).filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={newTechSkill}
              onChange={(e) => setNewTechSkill(e.target.value)}
              placeholder="Add technical skill..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <select
              value={newTechLevel}
              onChange={(e) =>
                setNewTechLevel(e.target.value as ProficiencyLevel)
              }
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              {PROFICIENCY_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addTechnicalSkill}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Add
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">
            Software Proficiency (with Levels)
          </h2>
          <div className="mt-3 space-y-2">
            {(draft.softwareProficiency ?? []).map((sw, idx) => (
              <div key={sw.id} className="flex items-center gap-2">
                <input
                  type="text"
                  value={sw.name}
                  onChange={(e) => {
                    const next = [...(draft.softwareProficiency ?? [])];
                    next[idx] = { ...sw, name: e.target.value };
                    setDraft({ ...draft, softwareProficiency: next });
                  }}
                  className="flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <select
                  value={sw.level}
                  onChange={(e) => {
                    const next = [...(draft.softwareProficiency ?? [])];
                    next[idx] = {
                      ...sw,
                      level: e.target.value as ProficiencyLevel,
                    };
                    setDraft({ ...draft, softwareProficiency: next });
                  }}
                  className="rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                >
                  {PROFICIENCY_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      softwareProficiency: (
                        draft.softwareProficiency ?? []
                      ).filter((_, i) => i !== idx),
                    })
                  }
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={newSoftware}
              onChange={(e) => setNewSoftware(e.target.value)}
              placeholder="Add software tool..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <select
              value={newSoftwareLevel}
              onChange={(e) =>
                setNewSoftwareLevel(e.target.value as ProficiencyLevel)
              }
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
            >
              {PROFICIENCY_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addSoftware}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Add
            </button>
          </div>
        </div>
      </div>

      {/* Achievements & Personal Projects (Distinct from Employment) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Verified Achievements
            </h2>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  achievements: [
                    ...(prev.achievements ?? []),
                    { id: `ach-${Date.now()}`, title: '', description: '' },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
          <div className="mt-3 space-y-2.5">
            {(draft.achievements ?? []).length === 0 && (
              <p className="text-xs text-slate-400">
                No extra achievements added yet.
              </p>
            )}
            {(draft.achievements ?? []).map((ach, idx) => (
              <div
                key={ach.id}
                className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/50 p-3"
              >
                <div className="flex justify-between gap-2">
                  <input
                    type="text"
                    placeholder="Achievement Title"
                    value={ach.title}
                    onChange={(e) => {
                      const next = [...(draft.achievements ?? [])];
                      next[idx] = { ...ach, title: e.target.value };
                      setDraft({ ...draft, achievements: next });
                    }}
                    className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        achievements: (draft.achievements ?? []).filter(
                          (_, i) => i !== idx
                        ),
                      })
                    }
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="Supporting details"
                  value={ach.description}
                  onChange={(e) => {
                    const next = [...(draft.achievements ?? [])];
                    next[idx] = { ...ach, description: e.target.value };
                    setDraft({ ...draft, achievements: next });
                  }}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Personal Projects & Self-Directed Learning
              </h2>
              <p className="text-[11px] text-amber-700">
                Tracked separately so AI never misrepresents personal projects as
                paid employment.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  personalProjects: [
                    ...(prev.personalProjects ?? []),
                    {
                      id: `proj-${Date.now()}`,
                      title: '',
                      description: '',
                      isPersonalLearning: true,
                    },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
          <div className="mt-3 space-y-2.5">
            {(draft.personalProjects ?? []).length === 0 && (
              <p className="text-xs text-slate-400">
                No personal projects added yet.
              </p>
            )}
            {(draft.personalProjects ?? []).map((proj, idx) => (
              <div
                key={proj.id}
                className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/50 p-3"
              >
                <div className="flex justify-between gap-2">
                  <input
                    type="text"
                    placeholder="Project Title"
                    value={proj.title}
                    onChange={(e) => {
                      const next = [...(draft.personalProjects ?? [])];
                      next[idx] = { ...proj, title: e.target.value };
                      setDraft({ ...draft, personalProjects: next });
                    }}
                    className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        personalProjects: (draft.personalProjects ?? []).filter(
                          (_, i) => i !== idx
                        ),
                      })
                    }
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="What you built or practiced"
                  value={proj.description}
                  onChange={(e) => {
                    const next = [...(draft.personalProjects ?? [])];
                    next[idx] = { ...proj, description: e.target.value };
                    setDraft({ ...draft, personalProjects: next });
                  }}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                />
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Performance Metrics & Career Objectives */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Typing & Demonstrable Performance
            </h2>
            <button
              type="button"
              onClick={() =>
                setDraft((prev) => ({
                  ...prev,
                  performanceMetrics: [
                    ...prev.performanceMetrics,
                    { id: `perf-${Date.now()}`, label: '', value: '' },
                  ],
                }))
              }
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {draft.performanceMetrics.map((m, idx) => (
              <div key={m.id} className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Metric"
                  value={m.label}
                  onChange={(e) => {
                    const next = [...draft.performanceMetrics];
                    next[idx] = { ...m, label: e.target.value };
                    setDraft({ ...draft, performanceMetrics: next });
                  }}
                  className="flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Value"
                  value={m.value}
                  onChange={(e) => {
                    const next = [...draft.performanceMetrics];
                    next[idx] = { ...m, value: e.target.value };
                    setDraft({ ...draft, performanceMetrics: next });
                  }}
                  className="w-28 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-semibold"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      performanceMetrics: draft.performanceMetrics.filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900">
            Target Career Objectives
          </h2>
          <p className="mt-0.5 text-[11px] text-amber-700">
            Target roles only — never treated as prior employment experience.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {draft.careerObjectives.map((obj, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700"
              >
                {obj}
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      careerObjectives: draft.careerObjectives.filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  className="text-slate-400 hover:text-rose-600"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="mt-3 flex gap-2">
            <input
              type="text"
              value={newObjective}
              onChange={(e) => setNewObjective(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addObjective();
                }
              }}
              placeholder="Add target role..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={addObjective}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Add
            </button>
          </div>
        </div>
      </div>

      {/* Additional Education & Training */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Additional Education & Training
          </h2>
          <button
            type="button"
            onClick={() =>
              setDraft((prev) => ({
                ...prev,
                additionalTraining: [
                  ...prev.additionalTraining,
                  {
                    id: `train-${Date.now()}`,
                    title: '',
                    provider: '',
                    details: '',
                  },
                ],
              }))
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Training
          </button>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {draft.additionalTraining.map((tr, idx) => (
            <div
              key={tr.id}
              className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3"
            >
              <div className="flex justify-between gap-2">
                <input
                  type="text"
                  placeholder="Course / Certification Title"
                  value={tr.title}
                  onChange={(e) => {
                    const next = [...draft.additionalTraining];
                    next[idx] = { ...tr, title: e.target.value };
                    setDraft({ ...draft, additionalTraining: next });
                  }}
                  className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      additionalTraining: draft.additionalTraining.filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Provider"
                  value={tr.provider}
                  onChange={(e) => {
                    const next = [...draft.additionalTraining];
                    next[idx] = { ...tr, provider: e.target.value };
                    setDraft({ ...draft, additionalTraining: next });
                  }}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  placeholder="Score / Details"
                  value={tr.details || ''}
                  onChange={(e) => {
                    const next = [...draft.additionalTraining];
                    next[idx] = { ...tr, details: e.target.value };
                    setDraft({ ...draft, additionalTraining: next });
                  }}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <ConfirmModal
        open={confirmReset}
        title="Reset Profile to Verified Defaults?"
        message="This will overwrite your current profile edits with the original preloaded verified credentials. This action cannot be undone."
        confirmLabel="Reset Profile"
        onConfirm={async () => {
          setConfirmReset(false);
          try {
            await onResetProfile();
          } catch {
            // Error surfaced by App-level error banner
          }
        }}
        onCancel={() => setConfirmReset(false)}
      />
    </div>
  );
};
