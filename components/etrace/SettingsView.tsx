'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Compass,
  FileText,
  FlaskConical,
  GraduationCap,
  Moon,
  RotateCcw,
  Scale,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useETrace } from './Providers';
import { Role } from '@/lib/data/types';

const DEMO_ROLES: Role[] = [
  'Super Administrator',
  'Evidence Collector',
  'Verification Analyst',
  'Independent Auditor',
  'Public User',
];

import { TeamPanel } from './TeamPanel';

export function SettingsView() {
  const {
    theme,
    setTheme,
    activeRole,
    setActiveRole,
    activeReviewerName,
    setActiveReviewerName,
    practiceMode,
    togglePracticeMode,
    resetPracticeData,
    resetDemoData,
    sessionUser,
    replayWelcome,
    resetAcademyProgress,
    startTour,
  } = useETrace();

  const [nameInput, setNameInput] = useState(activeReviewerName);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setActiveReviewerName(nameInput.trim());
    setStatusMessage(`Updated active analyst & learner profile to ${nameInput.trim()}.`);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <TeamPanel />
      {statusMessage && (
        <div className="rounded-[8px] border border-[var(--accent-verified)]/45 bg-[var(--accent-verified)]/10 px-4 py-2.5 text-xs text-[var(--accent-verified)]">
          {statusMessage}
        </div>
      )}

      {/* Appearance */}
      <section className="surface-card rounded-[10px] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Display Theme
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Switch between Ink (dark forensic terminal) and Paper (light editorial & print mode).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setTheme('ink')}
            className={`rounded-[8px] border p-4 text-left flex items-center gap-3 transition-colors ${
              theme === 'ink'
                ? 'border-[var(--accent-verified)] bg-[var(--accent-verified)]/10'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
            }`}
          >
            <Moon className="w-4 h-4 text-[var(--accent-evidence)] shrink-0" />
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Ink Theme (Default Dark)
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Calm low-glare slate surface for sustained verification review.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('paper')}
            className={`rounded-[8px] border p-4 text-left flex items-center gap-3 transition-colors ${
              theme === 'paper'
                ? 'border-[var(--accent-verified)] bg-[var(--accent-verified)]/10'
                : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
            }`}
          >
            <Sun className="w-4 h-4 text-[var(--accent-discrepancy)] shrink-0" />
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Paper Theme (Light & Print)
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Warm daylight paper palette tailored for briefs, certificates, and printing.
              </p>
            </div>
          </button>
        </div>
      </section>

      {/* Role & Learner Identity */}
      <section className="surface-card rounded-[10px] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Demo Role & Learner Profile
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Academy progress, badges, and certificates are stored per learner name.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="space-y-1.5 text-xs">
            <span className="font-medium text-[var(--text-primary)] block">
              Demo Role
            </span>
            <select
              value={activeRole}
              onChange={(e) => {
                const nextRole = e.target.value as Role;
                setActiveRole(nextRole);
                setStatusMessage(`Switched demo role to ${nextRole}.`);
              }}
              className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
            >
              {DEMO_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <form onSubmit={handleSaveName} className="space-y-1.5 text-xs">
            <label htmlFor="learner-name-input" className="font-medium text-[var(--text-primary)] block">
              Analyst / Learner Name
            </label>
            <div className="flex gap-2">
              <input
                id="learner-name-input"
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="flex-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              />
              <button
                type="submit"
                className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Onboarding, Tours, & Practice Mode */}
      <section className="surface-card rounded-[10px] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            E-TRACE Academy & Practice Sandbox
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Replay the first-run setup, launch guided tours, or switch into isolated Practice mode.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => void togglePracticeMode()}
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-3.5 py-2 text-xs font-semibold transition-colors ${
              practiceMode
                ? 'bg-[var(--accent-discrepancy)] text-[#0A0E13]'
                : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:bg-[var(--bg-raised)]'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
            {practiceMode ? 'Exit Practice Mode' : 'Enter Practice Mode'}
          </button>

          <button
            type="button"
            onClick={() => replayWelcome()}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
            Replay welcome
          </button>

          <button
            type="button"
            onClick={() => startTour('tour-app-shell')}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <Compass className="w-3.5 h-3.5 text-[var(--accent-verified)]" aria-hidden="true" />
            Take 2 minute tour
          </button>

          <Link
            href="/academy"
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <GraduationCap className="w-3.5 h-3.5 text-[var(--accent-verified)]" aria-hidden="true" />
            Open E-TRACE Academy
          </Link>
        </div>
      </section>

      {/* Local Data Resets */}
      <section className="surface-card rounded-[10px] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Local Storage & Sandbox Resets
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Resetting practice data clears only your training sandbox; resetting the live demo ledger restores initial seeded records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={async () => {
              await resetPracticeData();
              setStatusMessage('Practice sandbox data restored to clean seeded state.');
            }}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reset practice data
          </button>

          {!sessionUser && (
          <button
            type="button"
            onClick={async () => {
              await resetDemoData();
              setStatusMessage('Live demo ledger restored to initial seed.');
            }}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-discrepancy)]" aria-hidden="true" />
            Reset Demo Ledger
          </button>
          )}

          <button
            type="button"
            onClick={() => {
              resetAcademyProgress();
              setStatusMessage(`Cleared Academy progress for ${activeReviewerName}.`);
            }}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            Reset Academy Progress
          </button>
        </div>
      </section>
      {/* Governance, Methodology & Legal */}
      <section className="surface-card rounded-[10px] p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Governance, Methodology &amp; Data Protection
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Review E-TRACE independence standards, status definitions, NDPA 2023 safeguards, and the right-of-reply policy.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/governance"
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <Scale className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
            <span>Open Governance &amp; NDPA 2023 Policy</span>
          </Link>

          <Link
            href="/reports"
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <FileText className="w-3.5 h-3.5 text-[var(--accent-verified)]" aria-hidden="true" />
            <span>Forensic Verification Reports</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
