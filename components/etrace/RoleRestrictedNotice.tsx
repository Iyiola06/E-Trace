'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { useETrace } from './Providers';
import { Role } from '@/lib/data/types';

export function RoleRestrictedNotice({
  title = 'Not available for your role',
  reason,
  suggestedRoles = ['Verification Analyst', 'Independent Auditor', 'Super Administrator'],
}: {
  title?: string;
  reason: string;
  suggestedRoles?: Role[];
}) {
  const { activeRole, setActiveRole, sessionUser, practiceMode } = useETrace();
  const locked = Boolean(sessionUser) && !practiceMode;

  return (
    <div
      role="region"
      aria-label="Role access restriction"
      className="surface-card rounded-[10px] p-6 sm:p-8 max-w-2xl mx-auto space-y-5"
    >
      <div className="flex items-start gap-4">
        <div className="rounded-[8px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] p-3 text-[var(--accent-discrepancy)] shrink-0">
          <Lock className="w-5 h-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <p className="font-mono-tabular text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            Role-Based Access Control · Current Role: {activeRole}
          </p>
          <h2 className="font-serif-display text-2xl sm:text-3xl text-[var(--text-primary)]">
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
            {reason}
          </p>
        </div>
      </div>

      {locked && (
        <p className="text-sm text-[var(--text-muted)]">
          Your role is assigned by an administrator. Ask one to grant access if you need this module.
        </p>
      )}

      {!locked && suggestedRoles.length > 0 && (
        <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-4 space-y-2.5">
          <p className="text-xs font-medium text-[var(--text-primary)] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-verified)]" aria-hidden="true" />
            <span>Switch demo role to preview this module:</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {suggestedRoles.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setActiveRole(r)}
                className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-verified)] hover:text-[var(--accent-verified)] transition-colors"
              >
                Switch to {r}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Link
          href="/overview"
          className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-4 py-2 text-xs font-semibold hover:opacity-90"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Return to Overview</span>
        </Link>
        <Link
          href="/governance"
          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
        >
          <span>View Governance & Access Policy</span>
        </Link>
      </div>
    </div>
  );
}
