'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  FlaskConical,
  RotateCcw,
  X,
} from 'lucide-react';
import { useETrace } from './Providers';
import { PRACTICE_MISSIONS } from '@/lib/academy/missions';

export function PracticeBanner() {
  const {
    practiceMode,
    setPracticeMode,
    resetPracticeData,
    completedMissionIds,
  } = useETrace();
  const [missionsExpanded, setMissionsExpanded] = useState(false);
  const [resetting, setResetting] = useState(false);

  if (!practiceMode) return null;

  const handleReset = async () => {
    setResetting(true);
    try {
      await resetPracticeData();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div
      role="region"
      aria-label="Practice Sandbox Active"
      className="print:hidden border-b border-[var(--accent-discrepancy)]/40 bg-[var(--accent-discrepancy)]/10 px-4 sm:px-6 py-2.5"
    >
      <div className="mx-auto max-w-[1280px] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--accent-discrepancy)]/50 bg-[var(--accent-discrepancy)]/20 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-[var(--accent-discrepancy)] shrink-0">
            <FlaskConical className="w-3 h-3" aria-hidden="true" />
            PRACTICE MODE
          </span>
          <p className="text-[var(--text-primary)] truncate sm:whitespace-normal">
            Isolated training sandbox active. Your uploads, edits, and notes will not touch live data or the real audit log.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMissionsExpanded((e) => !e)}
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <span>
              Missions ({completedMissionIds.length}/{PRACTICE_MISSIONS.length})
            </span>
            {missionsExpanded ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleReset()}
            disabled={resetting}
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)] disabled:opacity-50"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            {resetting ? 'Resetting...' : 'Reset practice data'}
          </button>

          <button
            type="button"
            onClick={() => void setPracticeMode(false)}
            className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-3 h-3" aria-hidden="true" />
            Exit
          </button>
        </div>
      </div>

      {missionsExpanded && (
        <div className="mx-auto max-w-[1280px] mt-3 pt-3 border-t border-[var(--accent-discrepancy)]/25 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {PRACTICE_MISSIONS.map((mission) => {
            const done = completedMissionIds.includes(mission.id);
            return (
              <Link
                key={mission.id}
                href={mission.href}
                onClick={() => setMissionsExpanded(false)}
                className={`rounded-[6px] border p-3 transition-colors space-y-1.5 ${
                  done
                    ? 'border-[var(--accent-verified)]/50 bg-[var(--accent-verified)]/10'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-raised)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                    {mission.title}
                  </span>
                  {done ? (
                    <CheckCircle2
                      className="w-4 h-4 text-[var(--accent-verified)] shrink-0"
                      aria-label="Completed"
                    />
                  ) : (
                    <Circle
                      className="w-4 h-4 text-[var(--text-muted)] shrink-0"
                      aria-label="Pending"
                    />
                  )}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                  {mission.hint}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
