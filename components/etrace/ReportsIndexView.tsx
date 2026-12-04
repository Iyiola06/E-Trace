'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  FilePlus2,
  FileText,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { useETrace } from './Providers';
import { DemoDataLabel, HashChip } from './ui';
import { canPerformAction, redactTextPII } from '@/lib/auth/permissions';
import { formatUtcDate } from '@/lib/data/format';

export function ReportsIndexView() {
  const router = useRouter();
  const { snapshot, activeRole, generateVerificationReport } = useETrace();

  const [targetType, setTargetType] = useState<'polling_unit' | 'investigation'>(
    'polling_unit'
  );
  const [selectedUnitId, setSelectedUnitId] = useState('pu-006');
  const [selectedInvId, setSelectedInvId] = useState(
    snapshot.investigations[0]?.id ?? ''
  );

  const canGenerate = canPerformAction(activeRole, 'generate_report');

  const visibleReports = useMemo(() => {
    if (activeRole === 'Public User') {
      return snapshot.reports.filter((r) => r.isReleasableToPublic);
    }
    return snapshot.reports;
  }, [snapshot.reports, activeRole]);

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canGenerate) return;
    const targetId =
      targetType === 'polling_unit' ? selectedUnitId : selectedInvId;
    if (!targetId) return;
    const created = generateVerificationReport({ targetType, targetId });
    router.push(`/reports/${created.id}`);
  };

  return (
    <div className="space-y-6">
      {/* Neutrality & Reproducibility Notice */}
      <div
        role="note"
        aria-label="Report Methodology Notice"
        className="rounded-[8px] border border-[var(--accent-evidence-border)] bg-[var(--accent-evidence-bg)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-start sm:items-center gap-2.5 text-xs text-[var(--text-primary)]">
          <Scale className="w-4 h-4 shrink-0 text-[var(--accent-evidence)] mt-0.5 sm:mt-0" aria-hidden="true" />
          <span>
            Forensic reports render in Paper editorial mode and embed SHA-256 verification metadata (`reportHash`, `claimIds`, `ruleSetVersion`) for reproducible audit review.
          </span>
        </div>
        <DemoDataLabel />
      </div>

      {/* Report Generator */}
      {canGenerate ? (
        <form
          onSubmit={handleGenerate}
          className="surface-card rounded-[10px] p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
                Generate Forensic Verification Report
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Compile election identification, SHA-256 document chains, stage comparisons, deterministic rule checks, and unresolved questions into a printable Paper brief.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <label className="space-y-1.5 text-xs">
              <span className="font-medium text-[var(--text-primary)] block">
                Report Subject Type
              </span>
              <select
                value={targetType}
                onChange={(e) =>
                  setTargetType(e.target.value as 'polling_unit' | 'investigation')
                }
                className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                <option value="polling_unit">Polling Unit Verification Brief</option>
                <option value="investigation">Investigation Case Dossier</option>
              </select>
            </label>

            {targetType === 'polling_unit' ? (
              <label className="space-y-1.5 text-xs">
                <span className="font-medium text-[var(--text-primary)] block">
                  Select Polling Unit
                </span>
                <select
                  value={selectedUnitId}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  {snapshot.pollingUnits.map((pu) => (
                    <option key={pu.id} value={pu.id}>
                      {pu.code} · {pu.name} ({pu.verificationStatus})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="space-y-1.5 text-xs">
                <span className="font-medium text-[var(--text-primary)] block">
                  Select Investigation Case
                </span>
                <select
                  value={selectedInvId}
                  onChange={(e) => setSelectedInvId(e.target.value)}
                  className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                >
                  {snapshot.investigations.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.caseCode} · {inv.title}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-4 py-2 text-xs font-semibold hover:opacity-90"
            >
              <FilePlus2 className="w-4 h-4" aria-hidden="true" />
              <span>Generate Paper Brief</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="surface-raised rounded-[8px] px-4 py-3 text-xs text-[var(--text-muted)] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--accent-evidence)] shrink-0" aria-hidden="true" />
          <span>
            {activeRole} has read-only access to published, releasable verification reports. Switch to Verification Analyst or Independent Auditor to generate new briefs.
          </span>
        </div>
      )}

      {/* Published & Generated Reports List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
            Verification Reports Ledger ({visibleReports.length})
          </h2>
        </div>

        {visibleReports.length === 0 ? (
          <div className="surface-card rounded-[10px] p-8 text-center text-xs text-[var(--text-muted)]">
            No releasable reports available yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleReports.map((rep) => (
              <div
                key={rep.id}
                className="surface-card rounded-[10px] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs font-semibold text-[var(--accent-evidence)]">
                      {rep.reportCode}
                    </span>
                    <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
                      {rep.status}
                    </span>
                  </div>
                  <h3 className="font-serif-display text-xl text-[var(--text-primary)] leading-snug">
                    {rep.title}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                    {redactTextPII(rep.subtitle, activeRole)}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] font-mono-tabular">
                    {rep.locationLabel}
                  </p>
                </div>

                <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <HashChip hash={rep.sha256Digest} label="Digest" />
                    <p className="text-[10px] text-[var(--text-muted)] font-mono-tabular">
                      Ruleset v{rep.ruleSetVersion} · {formatUtcDate(rep.publishedAt)}
                    </p>
                  </div>
                  <Link
                    href={`/reports/${rep.id}`}
                    className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-verified)] hover:text-[var(--accent-verified)] transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Open Paper Report</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
