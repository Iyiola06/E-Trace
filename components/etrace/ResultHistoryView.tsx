'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  FileCheck2,
  FilePlus2,
  FileText,
  History,
  Lock,
  Scale,
  SearchCheck,
  ShieldAlert,
} from 'lucide-react';
import { useETrace } from './Providers';
import {
  AccessLevelBadge,
  DemoDataLabel,
  HashChip,
  SourceClassificationBadge,
  StatusBadge,
} from './ui';
import { formatNumberEn } from '@/lib/data/format';
import { EvidenceRelationshipGraph } from './EvidenceRelationshipGraph';
import { TermTooltip } from './TermTooltip';
import { canRoleAccessDocument } from '@/lib/data/repository';
import { getVaultBlob } from '@/lib/data/blobStore';
import { ORDERED_STAGES, STAGE_LABELS } from '@/lib/verification/engine';
import {
  ClaimField,
  ElectionStage,
  InvestigationStatusLabel,
  ResultDocument,
} from '@/lib/data/types';

const INVESTIGATION_STATUSES: InvestigationStatusLabel[] = [
  'Not flagged',
  'Flagged',
  'Under investigation',
  'Explained',
  'Unexplained',
  'Closed',
];

function investigationStatusStyle(status: InvestigationStatusLabel): {
  color: string;
  bg: string;
  border: string;
} {
  switch (status) {
    case 'Not flagged':
    case 'Explained':
    case 'Closed':
      return {
        color: 'var(--accent-verified)',
        bg: 'var(--accent-verified-bg)',
        border: 'var(--accent-verified-border)',
      };
    case 'Under investigation':
      return {
        color: 'var(--accent-evidence)',
        bg: 'var(--accent-evidence-bg)',
        border: 'var(--accent-evidence-border)',
      };
    case 'Unexplained':
      return {
        color: 'var(--accent-critical)',
        bg: 'var(--accent-critical-bg)',
        border: 'var(--accent-critical-border)',
      };
    default:
      return {
        color: 'var(--accent-discrepancy)',
        bg: 'var(--accent-discrepancy-bg)',
        border: 'var(--accent-discrepancy-border)',
      };
  }
}

function VaultDocThumbnail({ doc }: { doc: ResultDocument }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    if (doc.mimeType.startsWith('image/')) {
      getVaultBlob(doc.id, doc.sha256Hash).then((blob) => {
        if (!active || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      });
    }
    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [doc.id, doc.mimeType]);

  if (doc.mimeType === 'application/pdf') {
    return (
      <div className="h-24 w-full rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] flex flex-col items-center justify-center gap-1 text-[var(--text-muted)]">
        <FileText className="w-5 h-5 text-[var(--accent-discrepancy)]" aria-hidden="true" />
        <span className="font-mono-tabular text-[10px]">PDF Record</span>
      </div>
    );
  }

  if (!previewUrl) {
    return (
      <div className="h-24 w-full rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] flex flex-col items-center justify-center gap-1 text-[var(--text-muted)] px-2 text-center">
        <FileCheck2 className="w-4 h-4 text-[var(--accent-evidence)]" aria-hidden="true" />
        <span className="font-mono-tabular text-[10px] truncate max-w-full">
          {doc.documentCode}
        </span>
      </div>
    );
  }

  return (
    <div className="h-24 w-full rounded-[4px] border border-[var(--border-hairline)] bg-[#F5F2EA] overflow-hidden flex items-center justify-center">
      <img
        src={previewUrl}
        alt={`${doc.documentCode} document thumbnail`}
        className="w-full h-full object-cover object-top"
      />
    </div>
  );
}

function formatUtcTimestamp(iso?: string): string {
  if (!iso) return 'Timestamp unavailable';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
}

export function ResultHistoryView({ pollingUnitId }: { pollingUnitId: string }) {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const {
    snapshot,
    isHydrated,
    activeRole,
    verificationAlerts,
    updateUnitInvestigationStatus,
    openInvestigationForAlert,
    recordDocumentedCorrection,
    practiceMode,
    learnerProgress,
    markPracticeAction,
  } = useETrace();
  const reduceMotion = isHydrated && Boolean(shouldReduceMotion);

  useEffect(() => {
    if (
      practiceMode &&
      pollingUnitId === 'pu-006' &&
      !learnerProgress.practiceActions.visitedPu006Timeline
    ) {
      queueMicrotask(() => {
        markPracticeAction('visitedPu006Timeline', 'timeline_reader');
      });
    }
  }, [
    practiceMode,
    pollingUnitId,
    learnerProgress.practiceActions.visitedPu006Timeline,
    markPracticeAction,
  ]);

  const pollingUnit = useMemo(
    () => snapshot.pollingUnits.find((u) => u.id === pollingUnitId),
    [snapshot.pollingUnits, pollingUnitId]
  );

  const ward = useMemo(
    () => snapshot.wards.find((w) => w.id === pollingUnit?.wardId),
    [snapshot.wards, pollingUnit]
  );

  const lga = useMemo(
    () => snapshot.lgas.find((l) => l.id === pollingUnit?.lgaId),
    [snapshot.lgas, pollingUnit]
  );

  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [corrStage, setCorrStage] = useState<ElectionStage>('ward');
  const [corrCandidateId, setCorrCandidateId] = useState<string>('cand-a');
  const [corrDocId, setCorrDocId] = useState<string>('');
  const [corrValue, setCorrValue] = useState<string>('');
  const [corrReason, setCorrReason] = useState<string>('');
  const [corrError, setCorrError] = useState<string | null>(null);

  const canModifyInvestigation =
    activeRole === 'Super Administrator' ||
    activeRole === 'Verification Analyst' ||
    activeRole === 'Independent Auditor';

  // Active & historical claims for this polling unit
  const unitClaims = useMemo(
    () => snapshot.claims.filter((c) => c.pollingUnitId === pollingUnitId),
    [snapshot.claims, pollingUnitId]
  );

  const activeClaims = useMemo(() => {
    const supersededIds = new Set(
      unitClaims.map((c) => c.supersedesClaimId).filter((id): id is string => Boolean(id))
    );
    return unitClaims.filter((c) => !supersededIds.has(c.id));
  }, [unitClaims]);

  // All documents linked to this unit (direct pollingUnitId match, or referenced by claims)
  const unitDocuments = useMemo(() => {
    const claimDocIds = new Set(unitClaims.map((c) => c.documentId));
    const list = snapshot.documents.filter(
      (d) =>
        (d.pollingUnitId === pollingUnitId || claimDocIds.has(d.id)) &&
        d.status !== 'duplicate'
    );
    return list.sort((a, b) => {
      const stageDiff =
        ORDERED_STAGES.indexOf(a.stage) - ORDERED_STAGES.indexOf(b.stage);
      if (stageDiff !== 0) return stageDiff;
      return a.version - b.version;
    });
  }, [snapshot.documents, unitClaims, pollingUnitId]);

  const accessibleUnitDocs = useMemo(
    () => unitDocuments.filter((d) => canRoleAccessDocument(activeRole, d.accessLevel)),
    [unitDocuments, activeRole]
  );

  const unitAlerts = useMemo(
    () => verificationAlerts.filter((a) => a.pollingUnitId === pollingUnitId),
    [verificationAlerts, pollingUnitId]
  );

  const unitEvents = useMemo(
    () =>
      snapshot.resultEvents
        .filter((e) => e.pollingUnitId === pollingUnitId)
        .sort(
          (a, b) =>
            new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()
        ),
    [snapshot.resultEvents, pollingUnitId]
  );

  const currentStatus: InvestigationStatusLabel = useMemo(() => {
    if (snapshot.unitInvestigationStatus?.[pollingUnitId]) {
      return snapshot.unitInvestigationStatus[pollingUnitId];
    }
    if (unitAlerts.length > 0) {
      return unitAlerts[0].status;
    }
    return 'Not flagged';
  }, [snapshot.unitInvestigationStatus, pollingUnitId, unitAlerts]);

  // Build stage bundles
  const stageBundles = useMemo(() => {
    return ORDERED_STAGES.map((stage) => {
      const docs = unitDocuments.filter((d) => d.stage === stage);
      const visibleDocs = docs.filter((d) => canRoleAccessDocument(activeRole, d.accessLevel));
      const restrictedDocs = docs.filter((d) => !canRoleAccessDocument(activeRole, d.accessLevel));
      // Pick latest version visible doc as primary thumbnail
      const primaryDoc =
        [...visibleDocs].sort((a, b) => b.version - a.version)[0] ?? docs[0];
      const stageClaims = activeClaims.filter((c) => c.stage === stage);

      const getCandVal = (candId: string): number | null => {
        const cl = stageClaims.find((c) => c.candidateId === candId);
        return cl ? cl.value : null;
      };
      const getFieldVal = (field: ClaimField): number | null => {
        const cl = stageClaims.find((c) => c.field === field);
        return cl ? cl.value : null;
      };

      const timestampReliability: 'reliably_established' | 'unverified' =
        primaryDoc?.timestampReliability === 'unverified'
          ? 'unverified'
          : primaryDoc?.originalCreatedAt || primaryDoc?.timestampReliability === 'reliably_established'
          ? 'reliably_established'
          : 'unverified';

      const displayTimestamp = primaryDoc
        ? primaryDoc.originalCreatedAt || primaryDoc.capturedAt || primaryDoc.uploadedAt
        : stageClaims[0]?.recordedAt;

      return {
        stage,
        label: STAGE_LABELS[stage],
        docs,
        visibleDocs,
        restrictedDocs,
        primaryDoc,
        stageClaims,
        hasRecord: docs.length > 0 || stageClaims.length > 0,
        timestampReliability,
        displayTimestamp,
        getCandVal,
        getFieldVal,
      };
    });
  }, [unitDocuments, activeClaims, activeRole]);

  // Baseline stage values for comparison (first stage that has a numeric value per row)
  // And detect earliest stage containing any discrepancy
  const comparisonAnalysis = useMemo(() => {
    const candidateRows = snapshot.candidates.map((cand) => {
      let baseline: number | null = null;

      const cells = stageBundles.map((bundle) => {
        const val = bundle.getCandVal(cand.id);
        if (val === null) {
          return { stage: bundle.stage, value: null, delta: null as number | null, changed: false };
        }
        if (baseline === null) {
          baseline = val;
          return { stage: bundle.stage, value: val, delta: 0, changed: false };
        }
        const delta = val - baseline;
        const changed = delta !== 0;
        return { stage: bundle.stage, value: val, delta, changed };
      });

      const firstChangedStage: ElectionStage | null =
        cells.find((c) => c.changed)?.stage ?? null;

      return {
        key: cand.id,
        label: cand.fullName,
        sublabel: cand.partyCode,
        cells,
        firstChangedStage,
      };
    });

    const summarySpecs: Array<{ key: ClaimField; label: string; sublabel: string }> = [
      { key: 'valid_votes', label: 'Total Valid Votes', sublabel: 'Sum' },
      { key: 'rejected_votes', label: 'Rejected Ballots', sublabel: 'Void' },
      { key: 'total_votes_cast', label: 'Total Votes Cast', sublabel: 'Cast' },
      { key: 'accredited_voters', label: 'Accredited Voters', sublabel: 'Reg' },
    ];

    const summaryRows = summarySpecs.map((spec) => {
      let baseline: number | null = null;

      const cells = stageBundles.map((bundle) => {
        const val = bundle.getFieldVal(spec.key);
        if (val === null) {
          return { stage: bundle.stage, value: null, delta: null as number | null, changed: false };
        }
        if (baseline === null) {
          baseline = val;
          return { stage: bundle.stage, value: val, delta: 0, changed: false };
        }
        const delta = val - baseline;
        const changed = delta !== 0;
        return { stage: bundle.stage, value: val, delta, changed };
      });

      const firstChangedStage: ElectionStage | null =
        cells.find((c) => c.changed)?.stage ?? null;

      return {
        key: spec.key,
        label: spec.label,
        sublabel: spec.sublabel,
        cells,
        firstChangedStage,
      };
    });

    // Find earliest stage across all rows where a discrepancy first appears
    const allChangedStages = [...candidateRows, ...summaryRows]
      .map((r) => r.firstChangedStage)
      .filter((s): s is ElectionStage => Boolean(s));

    // Also factor in deterministic alerts if an intra-stage alert exists (e.g. over-accreditation or arithmetic)
    const alertStages = unitAlerts.map((a) => a.earliestStage);
    const combinedStages = [...allChangedStages, ...alertStages];

    let earliestDiscrepantStage: ElectionStage | null = null;
    if (combinedStages.length > 0) {
      combinedStages.sort(
        (a, b) => ORDERED_STAGES.indexOf(a) - ORDERED_STAGES.indexOf(b)
      );
      earliestDiscrepantStage = combinedStages[0];
    }

    return { candidateRows, summaryRows, earliestDiscrepantStage };
  }, [snapshot.candidates, stageBundles, unitAlerts]);

  // Compute connector deltas between adjacent populated timeline stages
  const connectorDeltas = useMemo(() => {
    const populatedIndices = stageBundles
      .map((b, i) => (b.hasRecord ? i : -1))
      .filter((i) => i !== -1);

    const map = new Map<number, { changed: boolean; summary: string }>();
    for (let k = 0; k < populatedIndices.length - 1; k++) {
      const idxA = populatedIndices[k];
      const idxB = populatedIndices[k + 1];
      const bA = stageBundles[idxA];
      const bB = stageBundles[idxB];

      const diffs: string[] = [];
      for (const cand of snapshot.candidates) {
        const vA = bA.getCandVal(cand.id);
        const vB = bB.getCandVal(cand.id);
        if (vA !== null && vB !== null && vA !== vB) {
          const d = vB - vA;
          diffs.push(`${cand.partyCode} ${d > 0 ? `+${d}` : d}`);
        }
      }
      if (diffs.length === 0) {
        const tA = bA.getFieldVal('total_votes_cast');
        const tB = bB.getFieldVal('total_votes_cast');
        if (tA !== null && tB !== null && tA !== tB) {
          const d = tB - tA;
          diffs.push(`Total ${d > 0 ? `+${d}` : d}`);
        }
      }

      map.set(idxA, {
        changed: diffs.length > 0,
        summary: diffs.length > 0 ? diffs.join(', ') : 'Consistent',
      });
    }
    return map;
  }, [stageBundles, snapshot.candidates]);

  // Superseding claims & rule exceptions for Corrections and Explanations panel
  const supersedingClaims = useMemo(() => {
    return unitClaims
      .filter((c) => Boolean(c.supersedesClaimId))
      .map((c) => {
        const previous = unitClaims.find((p) => p.id === c.supersedesClaimId);
        const doc = snapshot.documents.find((d) => d.id === c.documentId);
        const cand = snapshot.candidates.find((ca) => ca.id === c.candidateId);
        return { claim: c, previous, doc, cand };
      });
  }, [unitClaims, snapshot.documents, snapshot.candidates]);

  const activeRuleSet = snapshot.ruleSets?.[snapshot.elections[0]?.id ?? 'el-kora-gov-2026'];
  const unitExceptions = useMemo(() => {
    if (!activeRuleSet || !pollingUnit) return [];
    return activeRuleSet.exceptions.filter(
      (ex) =>
        ex.pollingUnitId === pollingUnit.id ||
        ex.wardId === pollingUnit.wardId ||
        ex.lgaId === pollingUnit.lgaId
    );
  }, [activeRuleSet, pollingUnit]);

  const unitInvestigations = useMemo(() => {
    const unitDiscIds = new Set(
      snapshot.discrepancies
        .filter((d) => d.pollingUnitId === pollingUnitId)
        .map((d) => d.id)
    );
    return snapshot.investigations.filter((inv) => unitDiscIds.has(inv.discrepancyId));
  }, [snapshot.discrepancies, snapshot.investigations, pollingUnitId]);

  if (!pollingUnit) {
    return (
      <div className="surface-card rounded-[8px] p-8 text-center space-y-3">
        <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
          Polling Unit Not Found
        </h2>
        <p className="text-xs text-[var(--text-muted)]">
          No polling unit matched identifier &ldquo;{pollingUnitId}&rdquo;.
        </p>
        <Link
          href="/result-history"
          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40"
        >
          <span>Browse All Polling Units</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>
    );
  }

  const statusColors = investigationStatusStyle(currentStatus);

  const handleOpenInvestigation = () => {
    const targetAlert = unitAlerts[0];
    if (!targetAlert) {
      updateUnitInvestigationStatus(
        pollingUnitId,
        'Under investigation',
        'Analyst opened investigation directly from Result History Reconstruction Engine.'
      );
      setStatusFeedback('Investigation status set to Under investigation.');
      return;
    }
    const inv = openInvestigationForAlert(targetAlert);
    setStatusFeedback(`Investigation ${inv.caseCode} is active and linked to this polling unit.`);
  };

  const handleSubmitCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    setCorrError(null);
    const num = Number(corrValue);
    if (corrValue.trim() === '' || Number.isNaN(num) || num < 0) {
      setCorrError('Enter a valid non-negative vote figure.');
      return;
    }
    if (!corrReason.trim() || corrReason.trim().length < 8) {
      setCorrError('Provide a documented explanation referencing supporting evidence.');
      return;
    }
    const chosenDocId = corrDocId || accessibleUnitDocs[0]?.id;
    if (!chosenDocId) {
      setCorrError('A registered evidence document must be linked to record a correction.');
      return;
    }
    recordDocumentedCorrection({
      pollingUnitId,
      stage: corrStage,
      candidateId: corrCandidateId,
      documentId: chosenDocId,
      newValue: num,
      reason: corrReason.trim(),
    });
    setCorrectionOpen(false);
    setCorrValue('');
    setCorrReason('');
    setStatusFeedback('Append-only superseding correction recorded with audit hash.');
  };

  return (
    <div className="space-y-8">
      {/* Persistent Neutrality Notice */}
      <div
        role="note"
        aria-label="Investigative Neutrality Notice"
        className="rounded-[8px] border border-[var(--accent-evidence-border)] bg-[var(--accent-evidence-bg)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-start sm:items-center gap-2.5 text-xs text-[var(--text-primary)]">
          <Scale className="w-4 h-4 shrink-0 text-[var(--accent-evidence)] mt-0.5 sm:mt-0" aria-hidden="true" />
          <span className="font-medium">
            An anomaly is an investigative lead, not proof of wrongdoing.
          </span>
          <span className="text-[var(--text-muted)] hidden md:inline">
            · Every stage figure traces back to a SHA-256 registered record or explicit gap marker.
          </span>
        </div>
        <DemoDataLabel />
      </div>

      {practiceMode && pollingUnitId === 'pu-006' && (
        <div className="rounded-[8px] border border-[var(--accent-verified)]/45 bg-[var(--accent-verified)]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <p className="font-semibold text-[var(--accent-verified)]">
              Practice Mission: Trace the +100 Variance
            </p>
            <p className="text-[var(--text-primary)] mt-0.5">
              Notice how Candidate A stays 320 through Electronic Upload and first jumps to 420 at Ward Collation.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              markPracticeAction('confirmedEarliestStage', 'timeline_reader')
            }
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-3 py-1.5 text-xs font-semibold hover:opacity-90"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            {learnerProgress.practiceActions.confirmedEarliestStage
              ? 'Earliest Stage Confirmed (Badge Earned)'
              : 'Confirm Earliest Stage Check'}
          </button>
        </div>
      )}

      {/* Unit Context & Investigation Status Header */}
      <section data-tour="rhre-status-bar" className="surface-card rounded-[8px] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="font-mono-tabular text-xs font-semibold text-[var(--accent-evidence)]">
                {pollingUnit.code}
              </span>
              <StatusBadge status={pollingUnit.verificationStatus} />
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                style={{
                  color: statusColors.color,
                  backgroundColor: statusColors.bg,
                  border: `1px solid ${statusColors.border}`,
                }}
              >
                <span>Investigation: {currentStatus}</span>
              </span>
            </div>

            <h2 className="font-serif-display text-2xl sm:text-3xl text-[var(--text-primary)]">
              {pollingUnit.name}
            </h2>

            <p className="text-xs text-[var(--text-muted)]">
              {lga?.name} LGA · {ward?.name} · Registered Voters:{' '}
              <span className="font-mono-tabular text-[var(--text-primary)]">
                {formatNumberEn(pollingUnit.registeredVoters)}
              </span>{' '}
              · Accredited Voters:{' '}
              <span className="font-mono-tabular text-[var(--text-primary)]">
                {formatNumberEn(pollingUnit.accreditedVoters)}
              </span>
              {pollingUnit.scenarioLabel ? ` · ${pollingUnit.scenarioLabel}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="flex items-center gap-1.5">
              <span className="sr-only">Switch polling unit</span>
              <select
                aria-label="Switch polling unit"
                value={pollingUnitId}
                onChange={(e) => router.push(`/result-history/${e.target.value}`)}
                className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] max-w-[260px]"
              >
                {snapshot.pollingUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code} · {u.name}
                    {u.scenarioLabel ? ` (${u.scenarioLabel})` : ''}
                  </option>
                ))}
              </select>
            </label>

            <Link
              href="/result-history"
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40 transition-colors"
            >
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>All Units</span>
            </Link>
          </div>
        </div>

        {/* Investigation Status Controls */}
        <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[var(--text-muted)]">Investigation status:</span>
            {canModifyInvestigation ? (
              <select
                aria-label="Update investigation status"
                value={currentStatus}
                onChange={(e) => {
                  const next = e.target.value as InvestigationStatusLabel;
                  updateUnitInvestigationStatus(pollingUnitId, next);
                  setStatusFeedback(`Status updated to ${next} and logged to audit chain.`);
                }}
                className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-xs text-[var(--text-primary)]"
              >
                {INVESTIGATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs font-medium text-[var(--text-primary)]">
                {currentStatus}
              </span>
            )}
            {statusFeedback && (
              <span className="text-xs text-[var(--accent-verified)]">{statusFeedback}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {unitAlerts.length > 0 && canModifyInvestigation && (
              <button
                type="button"
                onClick={handleOpenInvestigation}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] px-3 py-1.5 text-xs font-medium text-[var(--accent-discrepancy)] hover:opacity-90 transition-opacity"
              >
                <SearchCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {unitInvestigations.length > 0
                    ? `Active Case (${unitInvestigations[0].caseCode})`
                    : 'Open investigation'}
                </span>
              </button>
            )}
            <Link
              href="/discrepancies"
              className="inline-flex items-center gap-1 text-xs text-[var(--accent-evidence)] hover:underline"
            >
              <span>View all discrepancies</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* HERO SECTION 1: Horizontal Chronological Timeline (Vertical Stepper on Mobile) */}
      <section
        data-tour="rhre-timeline"
        aria-label="Chronological Result Transmission Timeline"
        className="space-y-3"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Chronological Result Transmission Timeline
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Six-stage reconstruction from polling unit sheet through electronic transmission, collation tiers, and final declaration
            </p>
          </div>
          {comparisonAnalysis.earliestDiscrepantStage && (
            <span className="inline-flex items-center gap-1.5 rounded-[4px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-discrepancy)]">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                Earliest variance: {STAGE_LABELS[comparisonAnalysis.earliestDiscrepantStage]}
              </span>
            </span>
          )}
        </div>

        {/* Desktop Horizontal Timeline */}
        <div className="hidden md:block overflow-x-auto pb-2">
          <div className="flex items-stretch min-w-[1160px]">
            {stageBundles.map((bundle, idx) => {
              const isEarliestDiscrepant =
                comparisonAnalysis.earliestDiscrepantStage === bundle.stage;
              const candAVal = bundle.getCandVal('cand-a');
              const candBVal = bundle.getCandVal('cand-b');
              const totalVal = bundle.getFieldVal('total_votes_cast');
              const connector = connectorDeltas.get(idx);
              const nextBundle = stageBundles[idx + 1];
              const nextIsDiscrepant =
                connector?.changed ||
                (nextBundle &&
                  comparisonAnalysis.earliestDiscrepantStage === nextBundle.stage &&
                  bundle.hasRecord &&
                  nextBundle.hasRecord);

              const primaryVisible =
                bundle.primaryDoc &&
                canRoleAccessDocument(activeRole, bundle.primaryDoc.accessLevel);

              return (
                <React.Fragment key={bundle.stage}>
                  <motion.article
                    initial={reduceMotion ? false : { opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      duration: 0.28,
                      delay: reduceMotion ? 0 : idx * 0.08,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                    className={`w-[186px] shrink-0 rounded-[8px] p-3.5 flex flex-col justify-between gap-3 ${
                      isEarliestDiscrepant
                        ? 'surface-card border-[var(--accent-discrepancy)]'
                        : bundle.hasRecord
                        ? 'surface-card'
                        : 'surface-raised opacity-75'
                    }`}
                    style={
                      isEarliestDiscrepant
                        ? { borderColor: 'var(--accent-discrepancy)' }
                        : undefined
                    }
                  >
                    <div className="space-y-2.5">
                      {/* Stage Number & Title */}
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          Stage {idx + 1}
                        </span>
                        {isEarliestDiscrepant && (
                          <span className="rounded-[3px] bg-[var(--accent-discrepancy-bg)] border border-[var(--accent-discrepancy-border)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-discrepancy)]">
                            Changed
                          </span>
                        )}
                      </div>
                      <h3 className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                        {bundle.label}
                      </h3>

                      {bundle.hasRecord ? (
                        <>
                          {/* Thumbnail or Restricted */}
                          {bundle.primaryDoc ? (
                            primaryVisible ? (
                              <Link
                                href={`/evidence-vault/${bundle.primaryDoc.id}`}
                                className="block hover:opacity-90 transition-opacity"
                                title={`Inspect ${bundle.primaryDoc.documentCode}`}
                              >
                                <VaultDocThumbnail doc={bundle.primaryDoc} />
                              </Link>
                            ) : (
                              <div className="h-24 w-full rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] flex flex-col items-center justify-center gap-1 p-2 text-center">
                                <Lock className="w-4 h-4 text-[var(--accent-discrepancy)]" aria-hidden="true" />
                                <span className="text-[10px] text-[var(--text-muted)]">
                                  Restricted ({bundle.primaryDoc.accessLevel})
                                </span>
                              </div>
                            )
                          ) : (
                            <div className="h-24 w-full rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] flex flex-col items-center justify-center gap-1 p-2 text-center">
                              <FileText className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                              <span className="text-[10px] text-[var(--text-muted)]">
                                Claim ledger entry
                              </span>
                            </div>
                          )}

                          {/* Source badge */}
                          {bundle.primaryDoc && (
                            <div className="flex flex-wrap items-center gap-1">
                              <SourceClassificationBadge
                                classification={bundle.primaryDoc.sourceClassification}
                              />
                            </div>
                          )}

                          {/* Timestamp & reliability flag */}
                          <div className="space-y-1">
                            <p className="font-mono-tabular text-[10px] text-[var(--text-muted)]">
                              {formatUtcTimestamp(bundle.displayTimestamp)}
                            </p>
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                                bundle.timestampReliability === 'reliably_established'
                                  ? 'text-[var(--accent-verified)]'
                                  : 'text-[var(--accent-discrepancy)]'
                              }`}
                            >
                              <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>
                                {bundle.timestampReliability === 'reliably_established'
                                  ? 'Reliably established'
                                  : 'Unverified'}
                              </span>
                            </span>
                          </div>

                          {/* Confirmed Key Figures */}
                          <div className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 space-y-1 font-mono-tabular text-[11px]">
                            <div className="flex items-center justify-between">
                              <span className="text-[var(--text-muted)]">Cand A (APC)</span>
                              <span
                                className={`font-semibold ${
                                  isEarliestDiscrepant
                                    ? 'text-[var(--accent-discrepancy)]'
                                    : 'text-[var(--text-primary)]'
                                }`}
                              >
                                {candAVal !== null ? formatNumberEn(candAVal) : 'N/A'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-[var(--text-muted)]">Cand B (PDP)</span>
                              <span className="text-[var(--text-primary)]">
                                {candBVal !== null ? formatNumberEn(candBVal) : 'N/A'}
                              </span>
                            </div>
                            <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-1">
                              <span className="text-[var(--text-muted)]">Total Cast</span>
                              <span className="font-semibold text-[var(--text-primary)]">
                                {totalVal !== null ? formatNumberEn(totalVal) : 'N/A'}
                              </span>
                            </div>
                          </div>
                        </>
                      ) : (
                        <div className="h-44 rounded-[4px] border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)]/50 flex flex-col items-center justify-center p-3 text-center gap-1.5">
                          <span className="text-[11px] font-medium text-[var(--text-muted)]">
                            No documentation available
                          </span>
                          <span className="text-[10px] text-[var(--text-muted)] opacity-80">
                            Stage record not yet registered in Evidence Vault
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Hash Chip Footer */}
                    {bundle.primaryDoc && primaryVisible && (
                      <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
                        <HashChip hash={bundle.primaryDoc.sha256Hash} />
                        <Link
                          href={`/evidence-vault/${bundle.primaryDoc.id}`}
                          className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-evidence)] hover:underline"
                        >
                          <span>{bundle.primaryDoc.documentCode}</span>
                          <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        </Link>
                      </div>
                    )}
                  </motion.article>

                  {/* Connector between nodes */}
                  {idx < stageBundles.length - 1 && (
                    <div className="w-8 shrink-0 flex flex-col items-center justify-center relative">
                      <div
                        className="w-full h-[2px]"
                        style={{
                          backgroundColor: nextIsDiscrepant
                            ? 'var(--accent-discrepancy)'
                            : bundle.hasRecord && nextBundle?.hasRecord
                            ? 'var(--accent-verified)'
                            : 'var(--border-hairline)',
                        }}
                      />
                      {connector?.changed && (
                        <span className="mt-1.5 rounded-[3px] bg-[var(--accent-discrepancy-bg)] border border-[var(--accent-discrepancy-border)] px-1 py-0.5 font-mono-tabular text-[9px] font-semibold text-[var(--accent-discrepancy)] whitespace-nowrap">
                          {connector.summary.split(',')[0].replace(/^[A-Z]+\s*/, '')}
                        </span>
                      )}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Mobile Vertical Stepper Timeline */}
        <div className="md:hidden space-y-3">
          {stageBundles.map((bundle, idx) => {
            const isEarliestDiscrepant =
              comparisonAnalysis.earliestDiscrepantStage === bundle.stage;
            const candAVal = bundle.getCandVal('cand-a');
            const candBVal = bundle.getCandVal('cand-b');
            const totalVal = bundle.getFieldVal('total_votes_cast');
            const primaryVisible =
              bundle.primaryDoc &&
              canRoleAccessDocument(activeRole, bundle.primaryDoc.accessLevel);

            return (
              <div
                key={bundle.stage}
                className="surface-card rounded-[8px] p-4 space-y-3"
                style={
                  isEarliestDiscrepant
                    ? { borderColor: 'var(--accent-discrepancy)' }
                    : undefined
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="font-mono-tabular text-[10px] uppercase text-[var(--text-muted)]">
                      Stage {idx + 1}
                    </span>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      {bundle.label}
                    </h3>
                  </div>
                  {bundle.primaryDoc && (
                    <SourceClassificationBadge
                      classification={bundle.primaryDoc.sourceClassification}
                    />
                  )}
                </div>

                {bundle.hasRecord ? (
                  <div className="space-y-2.5">
                    {bundle.primaryDoc && primaryVisible && (
                      <VaultDocThumbnail doc={bundle.primaryDoc} />
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono-tabular text-[var(--text-muted)]">
                        {formatUtcTimestamp(bundle.displayTimestamp)}
                      </span>
                      <span
                        className={
                          bundle.timestampReliability === 'reliably_established'
                            ? 'text-[var(--accent-verified)]'
                            : 'text-[var(--accent-discrepancy)]'
                        }
                      >
                        {bundle.timestampReliability === 'reliably_established'
                          ? 'Reliably established'
                          : 'Unverified'}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2 font-mono-tabular text-xs">
                      <div>
                        <span className="block text-[10px] text-[var(--text-muted)]">Cand A</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {candAVal ?? 'N/A'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--text-muted)]">Cand B</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {candBVal ?? 'N/A'}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[var(--text-muted)]">Total</span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {totalVal ?? 'N/A'}
                        </span>
                      </div>
                    </div>
                    {bundle.primaryDoc && primaryVisible && (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <HashChip hash={bundle.primaryDoc.sha256Hash} />
                        <Link
                          href={`/evidence-vault/${bundle.primaryDoc.id}`}
                          className="text-xs text-[var(--accent-evidence)] hover:underline"
                        >
                          {bundle.primaryDoc.documentCode}
                        </Link>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    No documentation available for this stage.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* HERO SECTION 2: Stage-by-Stage Comparison Table */}
      <section
        data-tour="rhre-comparison-table"
        aria-label="Stage-by-Stage Comparison Table"
        className="surface-card rounded-[8px] overflow-hidden"
      >
        <div className="p-5 border-b border-[var(--border-hairline)] flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Stage-by-Stage Figure Comparison
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Unchanged figures remain neutral; cells that diverge from the baseline polling unit record highlight in amber with exact variance
            </p>
          </div>
          {comparisonAnalysis.earliestDiscrepantStage && (
            <div className="rounded-[6px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] px-3 py-1.5 text-xs font-medium text-[var(--accent-discrepancy)]">
              Earliest available record containing the discrepancy:{' '}
              <strong>{STAGE_LABELS[comparisonAnalysis.earliestDiscrepantStage]}</strong>
            </div>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)]/60 text-[var(--text-muted)]">
                <th className="py-3 px-4 font-medium min-w-[210px]">Candidate / Metric</th>
                {stageBundles.map((b) => {
                  const isEarliest =
                    comparisonAnalysis.earliestDiscrepantStage === b.stage;
                  return (
                    <th
                      key={b.stage}
                      className={`py-3 px-3 font-medium text-right min-w-[138px] ${
                        isEarliest ? 'bg-[var(--accent-discrepancy-bg)]' : ''
                      }`}
                    >
                      <div className="flex flex-col items-end gap-1">
                        <span
                          className={
                            isEarliest
                              ? 'text-[var(--accent-discrepancy)] font-semibold'
                              : 'text-[var(--text-primary)]'
                          }
                        >
                          {b.label}
                        </span>
                        {isEarliest && (
                          <span className="text-[10px] leading-tight font-medium text-[var(--accent-discrepancy)] text-right">
                            Earliest available record containing the discrepancy
                          </span>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="divide-y divide-[var(--border-hairline)]">
              {comparisonAnalysis.candidateRows.map((row) => (
                <tr key={row.key} className="hover:bg-[var(--bg-raised)]/30">
                  <td className="py-3 px-4">
                    <div className="font-medium text-[var(--text-primary)]">{row.label}</div>
                    <div className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {row.sublabel}
                    </div>
                  </td>
                  {row.cells.map((cell) => {
                    const isEarliestCol =
                      comparisonAnalysis.earliestDiscrepantStage === cell.stage;
                    return (
                      <td
                        key={cell.stage}
                        className={`py-3 px-3 text-right font-mono-tabular ${
                          cell.changed
                            ? 'bg-[var(--accent-discrepancy-bg)] text-[var(--accent-discrepancy)] font-semibold'
                            : isEarliestCol
                            ? 'bg-[var(--accent-discrepancy-bg)]/35 text-[var(--text-primary)]'
                            : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {cell.value === null ? (
                          <span className="text-[11px] font-sans text-[var(--text-muted)]">
                            Not recorded
                          </span>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <span>{formatNumberEn(cell.value)}</span>
                            {cell.changed && cell.delta !== null && (
                              <span className="inline-flex items-center gap-0.5 rounded-[3px] border border-[var(--accent-discrepancy-border)] bg-[var(--bg-surface)] px-1 py-0.5 text-[10px] font-semibold">
                                {cell.delta > 0 ? (
                                  <ArrowUp className="w-2.5 h-2.5" aria-hidden="true" />
                                ) : (
                                  <ArrowDown className="w-2.5 h-2.5" aria-hidden="true" />
                                )}
                                <span>{cell.delta > 0 ? `+${cell.delta}` : cell.delta}</span>
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}

              {/* Summary Totals Separator */}
              {comparisonAnalysis.summaryRows.map((row) => (
                <tr
                  key={row.key}
                  className="bg-[var(--bg-raised)]/30 hover:bg-[var(--bg-raised)]/50"
                >
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[var(--text-primary)]">{row.label}</div>
                    <div className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {row.sublabel}
                    </div>
                  </td>
                  {row.cells.map((cell) => (
                    <td
                      key={cell.stage}
                      className={`py-3 px-3 text-right font-mono-tabular ${
                        cell.changed
                          ? 'bg-[var(--accent-discrepancy-bg)] text-[var(--accent-discrepancy)] font-semibold'
                          : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {cell.value === null ? (
                        <span className="text-[11px] font-sans text-[var(--text-muted)]">
                          Not recorded
                        </span>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <span>{formatNumberEn(cell.value)}</span>
                          {cell.changed && cell.delta !== null && (
                            <span className="inline-flex items-center gap-0.5 rounded-[3px] border border-[var(--accent-discrepancy-border)] bg-[var(--bg-surface)] px-1 py-0.5 text-[10px] font-semibold">
                              {cell.delta > 0 ? (
                                <ArrowUp className="w-2.5 h-2.5" aria-hidden="true" />
                              ) : (
                                <ArrowDown className="w-2.5 h-2.5" aria-hidden="true" />
                              )}
                              <span>{cell.delta > 0 ? `+${cell.delta}` : cell.delta}</span>
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* HERO SECTION 3: Evidence Relationship Graph */}
      <div data-tour="rhre-graph">
        <EvidenceRelationshipGraph
          documents={accessibleUnitDocs}
          claims={unitClaims}
          events={unitEvents}
          alerts={unitAlerts}
          candidates={snapshot.candidates}
        />
      </div>

      {/* HERO SECTION 4: Document History & Corrections / Explanations Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Document History Panel */}
        <section
          aria-label="Document History"
          className="lg:col-span-6 surface-card rounded-[8px] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
                Document History
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Immutable custody chain across stage sheets and upload versions
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
              {unitDocuments.length} records
            </span>
          </div>

          {unitDocuments.length === 0 ? (
            <div className="surface-raised rounded-[6px] p-5 text-xs text-[var(--text-muted)]">
              No documentation available in the Evidence Vault for this polling unit.
            </div>
          ) : (
            <div className="space-y-3">
              {unitDocuments.map((doc) => {
                const canAccess = canRoleAccessDocument(activeRole, doc.accessLevel);
                return (
                  <div
                    key={doc.id}
                    className="surface-raised rounded-[6px] p-3.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
                          {doc.documentCode}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                          v{doc.version}
                        </span>
                        <AccessLevelBadge level={doc.accessLevel} />
                      </div>
                      <StatusBadge status={doc.status} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="text-[var(--text-primary)] font-medium">
                        {STAGE_LABELS[doc.stage]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <SourceClassificationBadge classification={doc.sourceClassification} />
                      <span aria-hidden="true">·</span>
                      <span>{formatUtcTimestamp(doc.originalCreatedAt || doc.uploadedAt)}</span>
                    </div>

                    {doc.notes && (
                      <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                        {doc.notes}
                      </p>
                    )}

                    {canAccess ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <HashChip hash={doc.sha256Hash} label="SHA-256" />
                        <div className="flex items-center gap-3 text-xs">
                          <Link
                            href={`/evidence-vault/${doc.id}`}
                            className="inline-flex items-center gap-1 text-[var(--accent-evidence)] hover:underline"
                          >
                            <span>Inspect</span>
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </Link>
                          <Link
                            href={`/evidence-vault/${doc.id}/review`}
                            className="inline-flex items-center gap-1 text-[var(--accent-verified)] hover:underline"
                          >
                            <span>Review Split View</span>
                            <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[var(--accent-discrepancy)] flex items-center gap-1.5">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>
                          Document payload restricted for role {activeRole}. Switch role to inspect.
                        </span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Corrections and Explanations Panel */}
        <section
          data-tour="rhre-corrections"
          aria-label="Corrections and Explanations"
          className="lg:col-span-6 surface-card rounded-[8px] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-serif-display text-2xl text-[var(--text-primary)] inline-flex items-center">
                <span>Corrections and Explanations</span>
                <TermTooltip termId="supersede" />
                <TermTooltip termId="unexplained-difference" />
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Authorised correction memos, superseding claims, and verified rule exceptions
              </p>
            </div>
            {canModifyInvestigation && accessibleUnitDocs.length > 0 && (
              <button
                type="button"
                onClick={() => setCorrectionOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40 transition-colors"
              >
                <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Log Correction Memo</span>
              </button>
            )}
          </div>

          {correctionOpen && (
            <form
              onSubmit={handleSubmitCorrection}
              className="surface-raised rounded-[6px] p-4 space-y-3"
            >
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Append Authorised Superseding Correction
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-muted)]">Stage</span>
                  <select
                    value={corrStage}
                    onChange={(e) => setCorrStage(e.target.value as ElectionStage)}
                    className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    {ORDERED_STAGES.map((s) => (
                      <option key={s} value={s}>
                        {STAGE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-muted)]">Candidate</span>
                  <select
                    value={corrCandidateId}
                    onChange={(e) => setCorrCandidateId(e.target.value)}
                    className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    {snapshot.candidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} ({c.partyCode})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-muted)]">Supporting Evidence Doc</span>
                  <select
                    value={corrDocId || accessibleUnitDocs[0]?.id || ''}
                    onChange={(e) => setCorrDocId(e.target.value)}
                    className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                  >
                    {accessibleUnitDocs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.documentCode} ({STAGE_LABELS[d.stage]})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs">
                  <span className="text-[var(--text-muted)]">Corrected Vote Figure</span>
                  <input
                    type="number"
                    min={0}
                    value={corrValue}
                    onChange={(e) => setCorrValue(e.target.value)}
                    placeholder="e.g. 320"
                    className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs font-mono-tabular text-[var(--text-primary)]"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="text-[var(--text-muted)]">
                  Documented Reason &amp; Reference (required)
                </span>
                <textarea
                  rows={2}
                  value={corrReason}
                  onChange={(e) => setCorrReason(e.target.value)}
                  placeholder="Cite signed Form EC40G correction sheet or recount minute..."
                  className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                />
              </label>

              {corrError && (
                <p className="text-xs text-[var(--accent-critical)]">{corrError}</p>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCorrectionOpen(false)}
                  className="rounded-[6px] border border-[var(--border-hairline)] px-3 py-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-3 py-1.5 text-xs font-semibold hover:opacity-90"
                >
                  Append Correction Claim
                </button>
              </div>
            </form>
          )}

          {supersedingClaims.length === 0 && unitExceptions.length === 0 ? (
            <div className="rounded-[6px] border border-dashed border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <ShieldAlert className="w-4 h-4 text-[var(--accent-discrepancy)] shrink-0" aria-hidden="true" />
                <span>No documentation available</span>
              </div>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                No authorised correction memo, Form EC40G addendum, or verified rule exception has been recorded to explain figures on this polling unit.
              </p>
              {unitAlerts.length > 0 && (
                <div className="pt-2 border-t border-[var(--border-hairline)] space-y-1.5">
                  <p className="text-[11px] font-semibold text-[var(--accent-discrepancy)]">
                    Required Additional Evidence:
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-muted)]">
                    {unitAlerts.map((a) => (
                      <li key={a.id}>{a.requiredEvidence}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {supersedingClaims.map(({ claim, previous, doc, cand }) => (
                <div
                  key={claim.id}
                  className="surface-raised rounded-[6px] p-3.5 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-verified)]">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        Authorised Correction ({cand ? cand.partyCode : claim.field})
                      </span>
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {previous ? `${previous.value} -> ${claim.value}` : claim.value}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                    {claim.correctionReason}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                    <span>Recorded {formatUtcTimestamp(claim.recordedAt)}</span>
                    {doc && (
                      <Link
                        href={`/evidence-vault/${doc.id}`}
                        className="text-[var(--accent-evidence)] hover:underline"
                      >
                        Source: {doc.documentCode}
                      </Link>
                    )}
                  </div>
                </div>
              ))}

              {unitExceptions.map((ex, idx) => (
                <div
                  key={`${ex.ruleId}-${idx}`}
                  className="surface-raised rounded-[6px] p-3.5 space-y-1"
                >
                  <p className="text-xs font-semibold text-[var(--accent-evidence)]">
                    Configured Rule Exception: {ex.ruleId}
                  </p>
                  <p className="text-xs text-[var(--text-primary)]">{ex.reason}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Approved by {ex.approvedBy}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* Active Deterministic Alerts Summary for Unit */}
          {unitAlerts.length > 0 && (
            <div className="pt-2 space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Verification Engine Findings ({unitAlerts.length})
              </h3>
              <div className="space-y-2">
                {unitAlerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        {alert.category} · {STAGE_LABELS[alert.affectedStage]}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-[var(--accent-discrepancy)]">
                        {alert.severity} severity · v{alert.ruleSetVersion}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {alert.whatDetected}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
