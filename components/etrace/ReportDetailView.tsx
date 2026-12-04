'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Download,
  FileSpreadsheet,
  Printer,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { useETrace } from './Providers';
import { redactCollectorName, redactTextPII } from '@/lib/auth/permissions';
import { formatNumberEn, formatUtcShortDateTime } from '@/lib/data/format';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function ReportDetailView({ reportId }: { reportId: string }) {
  const { snapshot, activeRole, isHydrated } = useETrace();

  const report = snapshot.reports.find((r) => r.id === reportId);

  if (!isHydrated) {
    return (
      <div className="h-96 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] animate-pulse" />
    );
  }

  if (!report || (activeRole === 'Public User' && !report.isReleasableToPublic)) {
    return (
      <div className="surface-card rounded-[10px] p-8 text-center space-y-3 max-w-xl mx-auto">
        <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
          Verification Report Not Available
        </h2>
        <p className="text-xs text-[var(--text-muted)]">
          The requested report ID could not be located or is not releasable under the active role ({activeRole}).
        </p>
        <Link
          href="/reports"
          className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-4 py-2 text-xs font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Reports</span>
        </Link>
      </div>
    );
  }

  const visibleDocSnapshots =
    activeRole === 'Public User'
      ? report.documentSnapshots.filter((d) => d.accessLevel === 'Public')
      : report.documentSnapshots;

  const handlePrintPdf = () => {
    window.print();
  };

  const handleExportCsv = () => {
    const lines: string[] = [];
    lines.push(['section', 'field_or_item', 'stage_or_origin', 'value_or_original', 'subsequent_value', 'difference', 'hash_or_note'].map(escapeCsvCell).join(','));

    lines.push(['metadata', 'Report Code', 'E-TRACE', report.reportCode, '', '', report.status].map(escapeCsvCell).join(','));
    lines.push(['metadata', 'Election', '', report.electionTitle, '', '', report.locationLabel].map(escapeCsvCell).join(','));

    report.stageComparisons.forEach((row) => {
      lines.push(
        [
          'stage_comparison',
          row.candidateOrMetric,
          `${row.originalStage} vs ${row.subsequentStage}`,
          row.originalValue,
          row.subsequentValue,
          row.difference,
          '',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });

    visibleDocSnapshots.forEach((doc) => {
      lines.push(
        [
          'evidence_document',
          doc.documentCode,
          doc.stage,
          doc.category,
          doc.sourceClassification,
          redactCollectorName(doc.collectorName, activeRole),
          doc.sha256Hash,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });

    report.verificationResults.forEach((vr) => {
      lines.push(
        [
          'verification_rule',
          vr.ruleId,
          vr.ruleSetVersion,
          vr.title,
          vr.severity,
          vr.status,
          '',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });

    // Verification Metadata Footer for Reproducibility
    lines.push(['verification_footer', 'reportHash', 'SHA-256', report.sha256Digest, '', '', ''].map(escapeCsvCell).join(','));
    lines.push(['verification_footer', 'generatedAt', 'ISO-8601', report.publishedAt, '', '', ''].map(escapeCsvCell).join(','));
    lines.push(['verification_footer', 'ruleSetVersion', 'Deterministic', report.ruleSetVersion, '', '', ''].map(escapeCsvCell).join(','));
    lines.push(['verification_footer', 'claimIds', 'Append-only', report.claimIds.join('; '), '', '', ''].map(escapeCsvCell).join(','));

    const csv = lines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.reportCode.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Screen-Only Action Bar */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/reports"
          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>All Reports</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-4 py-2 text-xs font-semibold hover:opacity-90"
          >
            <Printer className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export PDF (Print Paper Brief)</span>
          </button>
        </div>
      </div>

      {/* Archival Paper-Theme Editorial Sheet */}
      <article
        aria-label="Forensic Verification Report Sheet"
        className="etrace-print-sheet rounded-[10px] border border-[#D9D4C7] bg-[#F5F2EA] p-4 sm:p-8 text-[#14181D]"
      >
        <div className="mx-auto max-w-4xl bg-[#FFFFFF] border border-[#D9D4C7] rounded-[6px] p-6 sm:p-10 space-y-8 shadow-sm">
          {/* Masthead */}
          <header className="border-b border-[#D9D4C7] pb-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tabular uppercase tracking-wider text-[#5A6572]">
              <span>E-TRACE FORENSIC VERIFICATION BRIEF · {report.reportCode}</span>
              <span className="rounded-[4px] border border-[#D9D4C7] bg-[#F5F2EA] px-2 py-0.5 font-semibold text-[#14181D]">
                Status: {report.status}
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="font-serif-display text-3xl sm:text-4xl text-[#14181D] leading-tight">
                {report.title}
              </h1>
              <p className="text-sm text-[#5A6572] leading-relaxed">
                {redactTextPII(report.subtitle, activeRole)}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs border-t border-[#D9D4C7]">
              <div>
                <span className="text-[#5A6572] block">Election</span>
                <span className="font-semibold text-[#14181D]">{report.electionTitle}</span>
              </div>
              <div>
                <span className="text-[#5A6572] block">Location Identification</span>
                <span className="font-mono-tabular font-semibold text-[#14181D]">
                  {report.locationLabel}
                </span>
              </div>
              <div>
                <span className="text-[#5A6572] block">Prepared By</span>
                <span className="font-medium text-[#14181D]">
                  {report.authorTeam} ({redactCollectorName(report.generatedBy, activeRole)})
                </span>
              </div>
              <div>
                <span className="text-[#5A6572] block">Published Timestamp</span>
                <span className="font-mono-tabular text-[#14181D]">
                  {new Date(report.publishedAt).toUTCString()}
                </span>
              </div>
            </div>

            <div className="rounded-[6px] border border-[#D9D4C7] bg-[#F5F2EA] px-3.5 py-2.5 flex items-start gap-2.5 text-[11px] text-[#14181D]">
              <Scale className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Independence & Demo Notice:</strong> E-TRACE is not an official election-result declaration authority. Anomalies indicate documentary leads requiring corroboration, not proof of wrongdoing. Demo data, not real results.
              </span>
            </div>
          </header>

          {/* 1. Issue Description */}
          <section className="space-y-2">
            <h2 className="font-serif-display text-2xl text-[#14181D]">
              1. Issue Description & Scope
            </h2>
            <p className="text-sm text-[#14181D] leading-relaxed">
              {redactTextPII(report.issueDescription, activeRole)}
            </p>
            <p className="text-xs text-[#5A6572]">{report.scopeSummary}</p>
          </section>

          {/* 2. Original vs Subsequent Figures */}
          {report.stageComparisons.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-serif-display text-2xl text-[#14181D]">
                2. Original vs. Subsequent Figures & Difference Calculations
              </h2>
              <div className="overflow-x-auto border border-[#D9D4C7] rounded-[6px]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F5F2EA] border-b border-[#D9D4C7] text-[#5A6572]">
                      <th className="py-2.5 px-3 font-semibold">Candidate / Metric</th>
                      <th className="py-2.5 px-3 font-semibold">Original Stage</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Original Figure</th>
                      <th className="py-2.5 px-3 font-semibold">Subsequent Stage</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Subsequent Figure</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Difference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9D4C7]">
                    {report.stageComparisons.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2.5 px-3 font-medium text-[#14181D]">
                          {row.candidateOrMetric}
                        </td>
                        <td className="py-2.5 px-3 text-[#5A6572]">{row.originalStage}</td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular">
                          {row.originalValue !== null ? formatNumberEn(row.originalValue) : 'N/A'}
                        </td>
                        <td className="py-2.5 px-3 text-[#5A6572]">{row.subsequentStage}</td>
                        <td className="py-2.5 px-3 text-right font-mono-tabular">
                          {row.subsequentValue !== null ? formatNumberEn(row.subsequentValue) : 'N/A'}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right font-mono-tabular font-semibold ${
                            row.difference && row.difference !== 0
                              ? 'text-[#B47506]'
                              : 'text-[#0E8A68]'
                          }`}
                        >
                          {row.difference === null
                            ? 'N/A'
                            : row.difference > 0
                            ? `+${row.difference}`
                            : row.difference}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 3. Relevant Documents & Evidence Fingerprints */}
          <section className="space-y-3">
            <h2 className="font-serif-display text-2xl text-[#14181D]">
              3. Relevant Documents & SHA-256 Evidence Fingerprints
            </h2>
            {visibleDocSnapshots.length === 0 ? (
              <p className="text-xs text-[#5A6572]">
                No public-tier source documents attached for the current role view.
              </p>
            ) : (
              <div className="overflow-x-auto border border-[#D9D4C7] rounded-[6px]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F5F2EA] border-b border-[#D9D4C7] text-[#5A6572]">
                      <th className="py-2.5 px-3 font-semibold">Document ID</th>
                      <th className="py-2.5 px-3 font-semibold">Category & Stage</th>
                      <th className="py-2.5 px-3 font-semibold">Classification</th>
                      <th className="py-2.5 px-3 font-semibold">Collector</th>
                      <th className="py-2.5 px-3 font-semibold">SHA-256 Fingerprint</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D9D4C7]">
                    {visibleDocSnapshots.map((doc) => (
                      <tr key={doc.id}>
                        <td className="py-2.5 px-3 font-mono-tabular font-semibold text-[#2563EB]">
                          {doc.documentCode}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-medium block">{doc.category}</span>
                          <span className="text-[11px] text-[#5A6572]">{doc.stage}</span>
                        </td>
                        <td className="py-2.5 px-3">{doc.sourceClassification}</td>
                        <td className="py-2.5 px-3 text-[#5A6572]">
                          {redactCollectorName(doc.collectorName, activeRole)}
                        </td>
                        <td className="py-2.5 px-3 font-mono-tabular text-[11px] break-all">
                          {doc.sha256Hash}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* 4. Chronological Event History & Verification Rules */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="space-y-3">
              <h2 className="font-serif-display text-2xl text-[#14181D]">
                4. Chronological Event History
              </h2>
              {report.chronologicalEvents.length === 0 ? (
                <p className="text-xs text-[#5A6572]">No timeline events logged for this subject.</p>
              ) : (
                <ol className="space-y-2.5 border-l border-[#D9D4C7] pl-4">
                  {report.chronologicalEvents.map((ev) => (
                    <li key={ev.id} className="space-y-0.5 text-xs">
                      <span className="font-mono-tabular text-[10px] text-[#5A6572]">
                        {formatUtcShortDateTime(ev.occurredAt)} · {ev.stage}
                      </span>
                      <p className="font-semibold text-[#14181D]">{ev.title}</p>
                      <p className="text-[#5A6572] leading-relaxed">
                        {redactTextPII(ev.description, activeRole)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="font-serif-display text-2xl text-[#14181D]">
                5. Deterministic Verification Results
              </h2>
              <div className="space-y-2">
                {report.verificationResults.map((vr, idx) => (
                  <div
                    key={idx}
                    className="rounded-[6px] border border-[#D9D4C7] bg-[#F5F2EA] p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-[11px] font-semibold text-[#14181D]">
                        {vr.ruleId}
                      </span>
                      <span className="font-semibold text-[#B47506]">{vr.status}</span>
                    </div>
                    <p className="text-[#14181D]">{vr.title}</p>
                    <p className="text-[10px] text-[#5A6572] font-mono-tabular">
                      Severity: {vr.severity} · Ruleset v{vr.ruleSetVersion}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* 6. Analyst Observations & Unresolved Questions */}
          <section className="space-y-4 border-t border-[#D9D4C7] pt-6">
            <h2 className="font-serif-display text-2xl text-[#14181D]">
              6. Analyst Observations & Unresolved Questions
            </h2>
            <p className="text-sm text-[#14181D] leading-relaxed">
              {redactTextPII(report.analystObservations, activeRole)}
            </p>

            {report.unresolvedQuestions.length > 0 && (
              <div className="rounded-[6px] border border-[#D9D4C7] bg-[#F5F2EA] p-4 space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5A6572]">
                  Unresolved Documentary Questions
                </h3>
                <ul className="list-disc pl-5 space-y-1 text-xs text-[#14181D]">
                  {report.unresolvedQuestions.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 7. Verification Metadata Footer for Reproducibility */}
          <footer className="border-t-2 border-[#14181D] pt-5 space-y-2 text-[11px] font-mono-tabular text-[#5A6572]">
            <div className="flex items-center gap-2 text-xs font-sans font-semibold text-[#14181D]">
              <ShieldCheck className="w-4 h-4 text-[#0E8A68]" aria-hidden="true" />
              <span>Verification Metadata Footer (Reproducibility Record)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <p className="break-all">
                <strong className="text-[#14181D]">reportHash:</strong> {report.sha256Digest}
              </p>
              <p>
                <strong className="text-[#14181D]">generatedAt:</strong> {report.publishedAt}
              </p>
              <p>
                <strong className="text-[#14181D]">ruleSetVersion:</strong> v{report.ruleSetVersion}
              </p>
              <p className="break-all">
                <strong className="text-[#14181D]">claimIds:</strong>{' '}
                {report.claimIds.length > 0 ? report.claimIds.join(', ') : 'election-aggregate'}
              </p>
            </div>
          </footer>
        </div>
      </article>
    </div>
  );
}
