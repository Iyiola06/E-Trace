'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  GitCommitHorizontal,
  Plus,
  UserCheck,
  X,
} from 'lucide-react';
import { useETrace } from './Providers';
import { HashChip, SourceClassificationBadge, StatusBadge } from './ui';
import { canRoleAccessDocument } from '@/lib/data/repository';
import { ElectionStage } from '@/lib/data/types';
import { formatNumberEn, formatUtcTime } from '@/lib/data/format';

export function ForensicInspectorDrawer() {
  const {
    snapshot,
    inspectedUnitId,
    setInspectedUnitId,
    activeRole,
    appendClaim,
  } = useETrace();

  const [showAppendForm, setShowAppendForm] = useState(false);
  const [selectedCandidateId, setSelectedCandidateId] = useState('cand-a');
  const [selectedStage, setSelectedStage] = useState<ElectionStage>('polling_unit');
  const [claimValue, setClaimValue] = useState('');
  const [claimReason, setClaimReason] = useState('');

  const bundle = useMemo(() => {
    if (!inspectedUnitId) return null;
    const pu = snapshot.pollingUnits.find((u) => u.id === inspectedUnitId);
    if (!pu) return null;
    const ward = snapshot.wards.find((w) => w.id === pu.wardId);
    const lga = snapshot.lgas.find((l) => l.id === pu.lgaId);
    const docs = snapshot.documents.filter(
      (d) =>
        d.pollingUnitId === pu.id &&
        canRoleAccessDocument(activeRole, d.accessLevel)
    );
    const claims = snapshot.claims.filter((c) => c.pollingUnitId === pu.id);
    const discrepancies = snapshot.discrepancies.filter((d) => d.pollingUnitId === pu.id);
    const events = snapshot.resultEvents.filter((e) => e.pollingUnitId === pu.id);
    return { pu, ward, lga, docs, claims, discrepancies, events };
  }, [inspectedUnitId, snapshot, activeRole]);

  if (!bundle) return null;

  const { pu, ward, lga, docs, claims, discrepancies, events } = bundle;

  const supersededIds = new Set(
    claims.map((c) => c.supersedesClaimId).filter((id): id is string => Boolean(id))
  );

  const canAppendClaim =
    activeRole === 'Verification Analyst' ||
    activeRole === 'Super Administrator' ||
    activeRole === 'Independent Auditor';

  const handleAppendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericVal = Number(claimValue);
    if (Number.isNaN(numericVal) || numericVal < 0) return;

    const targetDoc =
      docs.find((d) => d.stage === selectedStage && d.status !== 'duplicate') || docs[0];
    if (!targetDoc) return;

    // Find current active claim for same candidate/stage to supersede cleanly
    const priorClaim = claims.find(
      (c) =>
        c.stage === selectedStage &&
        c.candidateId === selectedCandidateId &&
        !supersededIds.has(c.id)
    );

    appendClaim({
      documentId: targetDoc.id,
      stage: selectedStage,
      pollingUnitId: pu.id,
      candidateId: selectedCandidateId,
      value: numericVal,
      enteredBy: 'usr-ana-01',
      confirmedBy: activeRole === 'Independent Auditor' ? 'usr-aud-01' : 'usr-ana-02',
      confidence: 0.99,
      supersedesClaimId: priorClaim?.id,
      correctionReason:
        claimReason.trim() || 'Appended via forensic verification desk review.',
    });

    setClaimValue('');
    setClaimReason('');
    setShowAppendForm(false);
  };

  const getUserName = (id?: string) =>
    snapshot.users.find((u) => u.id === id)?.name ?? id ?? 'Unconfirmed';

  const getCandidateLabel = (id?: string) => {
    if (!id) return 'Summary Field';
    const c = snapshot.candidates.find((cand) => cand.id === id);
    return c ? `${c.fullName} (${c.partyCode})` : id;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/60"
      onClick={() => setInspectedUnitId(null)}
    >
      <aside
        className="w-full max-w-2xl h-full overflow-y-auto bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] p-5 sm:p-6 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              <span className="font-mono-tabular text-[var(--text-primary)]">{pu.code}</span>
              <span aria-hidden="true">·</span>
              <span>{lga?.name}</span>
              <span aria-hidden="true">/</span>
              <span>{ward?.name}</span>
            </div>
            <h2
              id="inspector-title"
              className="font-serif-display text-2xl sm:text-3xl text-[var(--text-primary)]"
            >
              {pu.name}
            </h2>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <StatusBadge status={pu.verificationStatus} />
              {pu.scenarioLabel && (
                <span className="text-xs text-[var(--text-muted)]">{pu.scenarioLabel}</span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setInspectedUnitId(null)}
            aria-label="Close unit forensic drawer"
            className="rounded-[6px] border border-[var(--border-hairline)] p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Unit Voter Roll Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="surface-raised rounded-[6px] p-3">
            <p className="text-[11px] text-[var(--text-muted)]">Registered Voters</p>
            <p className="font-mono-tabular text-lg font-semibold text-[var(--text-primary)] mt-0.5">
              {formatNumberEn(pu.registeredVoters)}
            </p>
          </div>
          <div className="surface-raised rounded-[6px] p-3">
            <p className="text-[11px] text-[var(--text-muted)]">Accredited Voters</p>
            <p className="font-mono-tabular text-lg font-semibold text-[var(--text-primary)] mt-0.5">
              {formatNumberEn(pu.accreditedVoters)}
            </p>
          </div>
          <div className="surface-raised rounded-[6px] p-3 col-span-2 sm:col-span-1">
            <p className="text-[11px] text-[var(--text-muted)]">Stage Documents</p>
            <p className="font-mono-tabular text-lg font-semibold text-[var(--text-primary)] mt-0.5">
              {docs.length}
            </p>
          </div>
        </div>

        {/* Discrepancies / Investigative Leads */}
        {discrepancies.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-[var(--accent-discrepancy)]" aria-hidden="true" />
              <span>Documented Investigative Leads</span>
            </h3>
            {discrepancies.map((disc) => (
              <div
                key={disc.id}
                className="rounded-[8px] border p-4 space-y-2"
                style={{
                  backgroundColor:
                    disc.severity === 'critical'
                      ? 'var(--accent-critical-bg)'
                      : 'var(--accent-discrepancy-bg)',
                  borderColor:
                    disc.severity === 'critical'
                      ? 'var(--accent-critical-border)'
                      : 'var(--accent-discrepancy-border)',
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {disc.title}
                  </span>
                  <StatusBadge status={disc.severity === 'critical' ? 'critical' : 'discrepancy'} />
                </div>
                <p className="text-xs text-[var(--text-primary)]/90 leading-relaxed">
                  {disc.summary}
                </p>
                {disc.expectedValue !== undefined && disc.observedValue !== undefined && (
                  <div className="flex flex-wrap gap-4 pt-1 font-mono-tabular text-xs text-[var(--text-primary)]">
                    <span>Expected / Baseline: {disc.expectedValue}</span>
                    <span>Observed: {disc.observedValue}</span>
                    <span>Variance: +{disc.variance}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Documentary Chain of Custody */}
        <div className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
            <span>Stage Documents & SHA-256 Fingerprints</span>
          </h3>
          <div className="space-y-2.5">
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="surface-raised rounded-[8px] p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {doc.formType}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {doc.documentCode} · v{doc.version}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <SourceClassificationBadge classification={doc.sourceClassification} />
                    <StatusBadge status={doc.status} />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <HashChip hash={doc.sha256Hash} label="SHA-256" />
                  <Link
                    href={`/evidence-vault/${doc.id}`}
                    onClick={() => setInspectedUnitId(null)}
                    className="text-xs font-medium text-[var(--accent-evidence)] hover:underline"
                  >
                    Open in Evidence Vault →
                  </Link>
                </div>
                {doc.notes && (
                  <p className="text-xs text-[var(--text-muted)] pt-1 border-t border-[var(--border-hairline)]">
                    {doc.notes}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Append-Only Claims Ledger */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
              <GitCommitHorizontal className="w-3.5 h-3.5 text-[var(--accent-verified)]" aria-hidden="true" />
              <span>Append-Only Figure Claims ({claims.length})</span>
            </h3>

            {canAppendClaim && docs.length > 0 && (
              <button
                type="button"
                onClick={() => setShowAppendForm((v) => !v)}
                className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Append Claim</span>
              </button>
            )}
          </div>

          {showAppendForm && (
            <form
              onSubmit={handleAppendSubmit}
              className="surface-raised rounded-[8px] p-4 space-y-3 border border-[var(--accent-verified-border)]"
            >
              <p className="text-xs text-[var(--text-muted)]">
                Appending a new claim never overwrites prior figures; if an active claim exists for
                this candidate and stage, it will be linked via <code className="font-mono-tabular">supersedesClaimId</code>.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Stage</span>
                  <select
                    value={selectedStage}
                    onChange={(e) => setSelectedStage(e.target.value as ElectionStage)}
                    className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    <option value="polling_unit">Polling Unit</option>
                    <option value="ward">Ward Collation</option>
                    <option value="lga">LGA Collation</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Candidate</span>
                  <select
                    value={selectedCandidateId}
                    onChange={(e) => setSelectedCandidateId(e.target.value)}
                    className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    {snapshot.candidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.partyCode} · {c.fullName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] text-[var(--text-muted)]">Observed Votes</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={claimValue}
                    onChange={(e) => setClaimValue(e.target.value)}
                    placeholder="e.g. 320"
                    className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)]"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] text-[var(--text-muted)]">Audit Note / Rationale</span>
                <input
                  type="text"
                  value={claimReason}
                  onChange={(e) => setClaimReason(e.target.value)}
                  placeholder="Reference document line item or recount verification..."
                  className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                />
              </label>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAppendForm(false)}
                  className="px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-[6px] bg-[var(--accent-verified)] px-3.5 py-1.5 text-xs font-semibold text-[#0A0E13]"
                >
                  Commit Immutable Claim
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto rounded-[8px] border border-[var(--border-hairline)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-muted)]">
                  <th className="py-2.5 px-3 font-medium">Claim ID</th>
                  <th className="py-2.5 px-3 font-medium">Stage</th>
                  <th className="py-2.5 px-3 font-medium">Target</th>
                  <th className="py-2.5 px-3 font-medium text-right">Value</th>
                  <th className="py-2.5 px-3 font-medium">Review Chain</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {claims.map((claim) => {
                  const isSuperseded = supersededIds.has(claim.id);
                  return (
                    <tr
                      key={claim.id}
                      className={isSuperseded ? 'opacity-55 bg-[var(--bg-canvas)]' : 'hover:bg-[var(--bg-raised)]/50'}
                    >
                      <td className="py-2 px-3 font-mono-tabular whitespace-nowrap">
                        <span className="text-[var(--text-primary)]">{claim.id}</span>
                        {claim.supersedesClaimId && (
                          <span className="block text-[10px] text-[var(--accent-evidence)]">
                            supersedes {claim.supersedesClaimId}
                          </span>
                        )}
                        {isSuperseded && (
                          <span className="block text-[10px] text-[var(--accent-discrepancy)]">
                            superseded
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 whitespace-nowrap capitalize text-[var(--text-muted)]">
                        {claim.stage.replace('_', ' ')}
                      </td>
                      <td className="py-2 px-3 text-[var(--text-primary)]">
                        {claim.candidateId
                          ? getCandidateLabel(claim.candidateId)
                          : claim.field?.replace(/_/g, ' ')}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono-tabular font-semibold ${
                          isSuperseded ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {formatNumberEn(claim.value)}
                      </td>
                      <td className="py-2 px-3 text-[11px] text-[var(--text-muted)]">
                        <div className="flex items-center gap-1">
                          {claim.confirmedBy ? (
                            <CheckCircle2 className="w-3 h-3 text-[var(--accent-verified)] shrink-0" aria-hidden="true" />
                          ) : (
                            <UserCheck className="w-3 h-3 text-[var(--accent-pending)] shrink-0" aria-hidden="true" />
                          )}
                          <span className="truncate max-w-[160px]">
                            {getUserName(claim.enteredBy)} → {claim.confirmedBy ? getUserName(claim.confirmedBy) : 'Pending 2nd'}
                          </span>
                        </div>
                        {claim.correctionReason && (
                          <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                            {claim.correctionReason}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Result Events */}
        {events.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Timeline Events
            </h3>
            <div className="space-y-2">
              {events.map((evt) => (
                <div
                  key={evt.id}
                  className="surface-raised rounded-[6px] p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--text-primary)]">{evt.title}</span>
                    <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {formatUtcTime(evt.occurredAt)}
                    </span>
                  </div>
                  <p className="text-[var(--text-muted)]">{evt.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
