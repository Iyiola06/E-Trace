'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  FileCheck2,
  Lock,
  MessageSquarePlus,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { ROLE_PERMISSION_SPECS } from '@/lib/auth/permissions';
import { Role } from '@/lib/data/types';

export function GovernanceView() {
  const roles = Object.keys(ROLE_PERMISSION_SPECS) as Role[];

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Independence Statement */}
      <section
        aria-label="Independence Statement"
        className="surface-card rounded-[10px] p-6 space-y-3 border-[var(--accent-evidence-border)]"
      >
        <div className="flex items-center gap-2.5 text-[var(--accent-evidence)]">
          <Scale className="w-5 h-5 shrink-0" aria-hidden="true" />
          <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
            Independence Statement
          </h2>
        </div>
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          E-TRACE is not an official election-result declaration authority.
        </p>
        <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
          E-TRACE is an independent electoral verification and digital forensics workspace. It does not declare winners, certify statutory returns, or replace electoral commissions and tribunals. Every output represents documentary traceability across available source copies and must be read strictly as verifiable evidence or an investigative lead.
        </p>
      </section>

      {/* Verification Methodology Statement */}
      <section aria-label="Verification Methodology" className="surface-card rounded-[10px] p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <FileCheck2 className="w-5 h-5 text-[var(--accent-verified)] shrink-0" aria-hidden="true" />
          <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
            Verification Methodology
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
          <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
            <h3 className="font-semibold text-[var(--text-primary)]">1. Cryptographic Fingerprinting</h3>
            <p className="text-[var(--text-muted)]">
              Every uploaded file receives a client-side SHA-256 hash prior to registration. Originals are never overwritten; subsequent uploads for the same slot create version N+1 records linked to prior custody entries.
            </p>
          </div>
          <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
            <h3 className="font-semibold text-[var(--text-primary)]">2. AI Proposals, Human Confirmation</h3>
            <p className="text-[var(--text-muted)]">
              AI vision models propose structured ballot figures with bounding boxes and confidence scores. Fields below 0.85 confidence require human resolution, and numeric tallies require double-entry confirmation by two distinct reviewers.
            </p>
          </div>
          <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
            <h3 className="font-semibold text-[var(--text-primary)]">3. Append-Only Claims Ledger</h3>
            <p className="text-[var(--text-muted)]">
              Every confirmed figure is stored as a discrete claim referencing its source document and reviewer. Corrections append a superseding claim without erasing prior entries.
            </p>
          </div>
          <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-1.5">
            <h3 className="font-semibold text-[var(--text-primary)]">4. Deterministic Ruleset Evaluation</h3>
            <p className="text-[var(--text-muted)]">
              Versioned arithmetic, accreditation-ceiling, cross-stage consistency, and chain-completeness rules highlight discrepancies neutrally for human investigation.
            </p>
          </div>
        </div>
      </section>

      {/* Definitions: Verified, Disputed, Unexplained */}
      <section aria-label="Verification Status Definitions" className="surface-card rounded-[10px] p-6 space-y-4">
        <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
          Definitions of Verification States
        </h2>
        <div className="space-y-3 text-xs leading-relaxed">
          <div className="rounded-[8px] border border-[var(--accent-verified-border)] bg-[var(--accent-verified-bg)] p-4 flex items-start gap-3">
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-verified)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h3 className="font-semibold text-[var(--text-primary)]">Verified</h3>
              <p className="text-[var(--text-muted)]">
                Source documents have valid SHA-256 custody records, all extracted figures passed double-entry human confirmation, internal ballot arithmetic balances, and available collation stages match without unexplained variance. Verified means consistent with the examined documentary chain, not a legal declaration.
              </p>
            </div>
          </div>

          <div className="rounded-[8px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] p-4 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-[var(--accent-discrepancy)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h3 className="font-semibold text-[var(--text-primary)]">Disputed</h3>
              <p className="text-[var(--text-muted)]">
                Two or more records for the same polling unit or collation stage disagree (for example, an observer copy vs. an official collation entry), or reviewers recorded conflicting double-entry readings awaiting third-reviewer adjudication or documentary corroboration.
              </p>
            </div>
          </div>

          <div className="rounded-[8px] border border-[var(--accent-critical-border)] bg-[var(--accent-critical-bg)] p-4 flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-[var(--accent-critical)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <h3 className="font-semibold text-[var(--text-primary)]">Unexplained</h3>
              <p className="text-[var(--text-muted)]">
                A documented numerical difference, accreditation excess, or missing collation record has been detected and no official remark sheet, recount record, or verified documentary explanation currently accounts for it. Unexplained does not mean fraud; it indicates an unresolved evidentiary gap.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* NDPA 2023 Data Protection Notice */}
      <section aria-label="NDPA 2023 Data Protection Notice" className="surface-card rounded-[10px] p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <Lock className="w-5 h-5 text-[var(--accent-evidence)] shrink-0" aria-hidden="true" />
          <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
            Data Protection Notice (Nigeria Data Protection Act 2023)
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
          E-TRACE applies data-minimization and role-based access controls aligned with the Nigeria Data Protection Act 2023 (NDPA 2023). Personal voter registers are never published. Evidence documents are classified as Public, Restricted, or Confidential, and Public User views automatically redact collector names, contact details, and restricted internal audit trails.
        </p>
        <div className="overflow-x-auto pt-2">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                <th className="py-2 pr-3 font-medium">Role</th>
                <th className="py-2 px-3 font-medium">Max Doc Tier</th>
                <th className="py-2 px-3 font-medium">PII Redacted</th>
                <th className="py-2 pl-3 font-medium">Scope Summary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {roles.map((r) => {
                const spec = ROLE_PERMISSION_SPECS[r];
                return (
                  <tr key={r}>
                    <td className="py-2.5 pr-3 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      {r}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular text-[var(--accent-evidence)]">
                      {spec.maxDocumentAccess}
                    </td>
                    <td className="py-2.5 px-3 font-mono-tabular">
                      {spec.redactPersonalData ? 'Yes' : 'Authorized'}
                    </td>
                    <td className="py-2.5 pl-3 text-[var(--text-muted)]">{spec.summary}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Right of Reply Notice */}
      <section aria-label="Right of Reply Notice" className="surface-card rounded-[10px] p-6 space-y-3">
        <div className="flex items-center gap-2.5">
          <MessageSquarePlus className="w-5 h-5 text-[var(--accent-verified)] shrink-0" aria-hidden="true" />
          <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
            Right-of-Reply & Documentary Clarification Notice
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
          Electoral commissions, collation officers, accredited party agents, and civic observers have an equal right of reply on any documented variance or unresolved question. Clarifying remark sheets, certified recount minutes, or higher-resolution scans are appended as supplementary evidence versions alongside prior records, ensuring transparent public correction without altering historical custody logs.
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <Link
            href="/evidence-vault"
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-verified)]" aria-hidden="true" />
            <span>Submit Supplementary Evidence</span>
          </Link>
          <Link
            href="/academy/glossary"
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <span>Open Plain-Language Glossary</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
