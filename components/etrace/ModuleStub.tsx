'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CheckSquare,
  FileText,
  History,
  MapPin,
  ScrollText,
  SearchCheck,
  Settings,
  Vote,
} from 'lucide-react';
import { useETrace } from './Providers';
import { DemoDataLabel } from './ui';

type ModuleKey =
  | 'elections'
  | 'polling-units'
  | 'evidence-vault'
  | 'verification-queue'
  | 'result-history'
  | 'discrepancies'
  | 'investigations'
  | 'reports'
  | 'audit-log'
  | 'settings';

const MODULE_ICONS: Record<ModuleKey, React.ComponentType<{ className?: string }>> = {
  elections: Vote,
  'polling-units': MapPin,
  'evidence-vault': Archive,
  'verification-queue': CheckSquare,
  'result-history': History,
  discrepancies: AlertTriangle,
  investigations: SearchCheck,
  reports: FileText,
  'audit-log': ScrollText,
  settings: Settings,
};

export function ModuleStub({
  moduleKey,
  title,
  description,
  plannedCapabilities,
}: {
  moduleKey: ModuleKey;
  title: string;
  description: string;
  plannedCapabilities: string[];
}) {
  const { snapshot } = useETrace();
  const Icon = MODULE_ICONS[moduleKey];

  const getCountLabel = (): { count: number; label: string } => {
    switch (moduleKey) {
      case 'elections':
        return { count: snapshot.elections.length, label: 'Seeded Elections' };
      case 'polling-units':
        return { count: snapshot.pollingUnits.length, label: 'Seeded Polling Units' };
      case 'evidence-vault':
        return { count: snapshot.documents.length, label: 'Hashed Stage Documents' };
      case 'verification-queue':
        return {
          count: snapshot.claims.filter((c) => !c.confirmedBy).length,
          label: 'Claims Awaiting 2nd Confirmation',
        };
      case 'result-history':
        return { count: snapshot.claims.length, label: 'Append-Only Claims' };
      case 'discrepancies':
        return { count: snapshot.discrepancies.length, label: 'Documented Discrepancies' };
      case 'investigations':
        return { count: snapshot.investigations.length, label: 'Active Investigations' };
      case 'reports':
        return { count: snapshot.reports.length, label: 'Published Verification Reports' };
      case 'audit-log':
        return { count: snapshot.auditLogs.length, label: 'Immutable Audit Entries' };
      case 'settings':
        return { count: snapshot.users.length, label: 'Configured Demo Accounts' };
    }
  };

  const stat = getCountLabel();

  return (
    <div className="surface-card rounded-[10px] p-8 sm:p-12 max-w-3xl">
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--accent-evidence)]">
            <Icon className="w-5 h-5" aria-hidden="true" />
          </div>
          <DemoDataLabel />
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Module Staged · Empty State
          </p>
          <h2 className="font-serif-display text-3xl text-[var(--text-primary)]">{title}</h2>
          <p className="text-sm text-[var(--text-muted)] leading-relaxed max-w-2xl">
            {description}
          </p>
        </div>

        <div className="surface-raised rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[var(--text-muted)]">{stat.label}</p>
            <p className="font-serif-display text-3xl text-[var(--text-primary)] mt-0.5 tabular-nums">
              {stat.count}
            </p>
          </div>
          <p className="text-xs text-[var(--text-muted)] max-w-sm">
            Data records are already seeded and indexed in the local repository and inspectable
            from the Overview ledger.
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Scoped Module Capabilities
          </h3>
          <ul className="space-y-1.5 text-xs text-[var(--text-primary)] list-disc pl-5">
            {plannedCapabilities.map((cap, idx) => (
              <li key={idx}>{cap}</li>
            ))}
          </ul>
        </div>

        <div className="pt-2 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-3">
          <Link
            href="/overview"
            className="inline-flex items-center gap-2 rounded-[6px] bg-[var(--accent-verified)] px-4 py-2 text-xs font-semibold text-[#0A0E13] hover:opacity-90 transition-opacity"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Return to Forensic Overview</span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40 transition-colors"
          >
            <span>Public Landing Page</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
