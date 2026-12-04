'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Crosshair,
  Edit3,
  Eye,
  FileText,
  GitCommitHorizontal,
  Lock,
  Maximize2,
  RefreshCw,
  Scale,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useETrace } from './Providers';
import {
  ChainIntegrityIndicator,
  SourceClassificationBadge,
  StatusBadge,
} from './ui';
import { TermTooltip } from './TermTooltip';
import { getVaultBlob } from '@/lib/data/blobStore';
import { formatNumberEn, formatUtcShortDateTime } from '@/lib/data/format';
import { runDocumentExtraction } from '@/lib/data/extractClient';
import {
  computeQueueStage,
  ExtractionFieldStatus,
  ReviewableExtractedField,
} from '@/lib/data/extraction';
import { canRoleAccessDocument } from '@/lib/data/repository';
import { canPerformAction } from '@/lib/auth/permissions';
import { Role } from '@/lib/data/types';

function getConfidenceColor(conf: number, isNullVal: boolean): {
  stroke: string;
  bg: string;
  label: string;
} {
  if (isNullVal || conf < 0.65) {
    return {
      stroke: 'var(--accent-critical)',
      bg: 'var(--accent-critical-bg)',
      label: 'Low',
    };
  }
  if (conf < 0.85) {
    return {
      stroke: 'var(--accent-discrepancy)',
      bg: 'var(--accent-discrepancy-bg)',
      label: 'Medium',
    };
  }
  return {
    stroke: 'var(--accent-verified)',
    bg: 'var(--accent-verified-bg)',
    label: 'High',
  };
}

function FieldStatusChip({ status }: { status: ExtractionFieldStatus }) {
  const styles: Record<
    ExtractionFieldStatus,
    { color: string; bg: string; border: string }
  > = {
    Extracted: {
      color: 'var(--accent-evidence)',
      bg: 'var(--accent-evidence-bg)',
      border: 'var(--accent-evidence-border)',
    },
    'Needs review': {
      color: 'var(--accent-discrepancy)',
      bg: 'var(--accent-discrepancy-bg)',
      border: 'var(--accent-discrepancy-border)',
    },
    Confirmed: {
      color: 'var(--accent-verified)',
      bg: 'var(--accent-verified-bg)',
      border: 'var(--accent-verified-border)',
    },
    Rejected: {
      color: 'var(--accent-critical)',
      bg: 'var(--accent-critical-bg)',
      border: 'var(--accent-critical-border)',
    },
  };

  const st = styles[status];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap"
      style={{
        color: st.color,
        backgroundColor: st.bg,
        border: `1px solid ${st.border}`,
      }}
    >
      <span
        aria-hidden="true"
        className="w-1.5 h-1.5 rounded-full shrink-0"
        style={{ backgroundColor: st.color }}
      />
      <span>{status}</span>
    </span>
  );
}

const REVIEWER_PRESETS: Array<{ name: string; role: Role }> = [
  { name: 'Tunde Adeyemi', role: 'Verification Analyst' },
  { name: 'Halima Bello', role: 'Verification Analyst' },
  { name: 'Prof. Samuel Osei', role: 'Independent Auditor' },
  { name: 'Adaeze Nwosu', role: 'Super Administrator' },
  { name: 'Ibrahim Musa', role: 'Evidence Collector' },
];

export function DocumentReviewWorkspace({ documentId }: { documentId: string }) {
  const searchParams = useSearchParams();
  const autoStart = searchParams.get('autostart') === '1';

  const {
    snapshot,
    activeRole,
    setActiveRole,
    activeReviewerName,
    setActiveReviewerName,
    isHydrated,
    saveReviewSession,
    submitFieldReview,
    correctConfirmedField,
  } = useETrace();

  const doc = useMemo(
    () => snapshot.documents.find((d) => d.id === documentId),
    [snapshot.documents, documentId]
  );

  const session = snapshot.reviewSessions[documentId];

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [selectedFieldId, setSelectedFieldId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'document' | 'fields'>('fields');

  // Viewer zoom/pan
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef({ x: 0, y: 0 });

  // Per-field editor controls
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [draftReasons, setDraftReasons] = useState<Record<string, string>>({});
  const [r2Inputs, setR2Inputs] = useState<Record<string, string>>({});
  const [r3Inputs, setR3Inputs] = useState<Record<string, string>>({});
  const [correctingFieldId, setCorrectingFieldId] = useState<string | null>(null);
  const [correctionValue, setCorrectionValue] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'ok' | 'err';
    message: string;
  } | null>(null);

  const rowRefs = useRef<Record<string, HTMLTableRowElement | null>>({});
  const autoStartedRef = useRef(false);

  const canView = doc ? canRoleAccessDocument(activeRole, doc.accessLevel) : false;
  const canReview = canPerformAction(activeRole, 'review_extraction');

  useEffect(() => {
    if (!doc || !canView || !isHydrated) return;
    let active = true;
    let url: string | null = null;
    getVaultBlob(doc.id, doc.sha256Hash).then((blob) => {
      if (!active || !blob) return;
      url = URL.createObjectURL(blob);
      setBlobUrl(url);
    });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [doc, canView, isHydrated]);

  const handleRunExtraction = async () => {
    if (!doc || !canReview) return;
    setExtracting(true);
    setExtractError(null);
    try {
      const nextSession = await runDocumentExtraction({
        doc,
        snapshot,
        assigneeName: activeReviewerName,
      });
      saveReviewSession(nextSession);
      setActionFeedback({
        type: 'ok',
        message:
          nextSession.extractionMode === 'gemini_vision'
            ? `Extracted ${nextSession.fields.length} fields via ${nextSession.modelLabel}.`
            : `Completed simulated extraction fallback (${nextSession.fields.length} fields).`,
      });
    } catch (err) {
      setExtractError(
        err instanceof Error ? err.message : 'Unable to extract figures from document.'
      );
    } finally {
      setExtracting(false);
    }
  };

  useEffect(() => {
    if (
      autoStart &&
      isHydrated &&
      doc &&
      canView &&
      canReview &&
      !session &&
      !autoStartedRef.current
    ) {
      autoStartedRef.current = true;
      queueMicrotask(() => {
        void handleRunExtraction();
      });
    }
  });

  const selectAndScrollToField = (fieldId: string) => {
    setSelectedFieldId(fieldId);
    setMobileTab('fields');
    const rowEl = rowRefs.current[fieldId];
    if (rowEl) {
      rowEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const locateBoxOnDocument = (fieldId: string) => {
    setSelectedFieldId(fieldId);
    setMobileTab('document');
  };

  // Live arithmetic checks computed from current values
  const arithmeticSummary = useMemo(() => {
    if (!session) return null;
    const activeFields = session.fields.filter((f) => f.status !== 'Rejected');
    const candidateFields = activeFields.filter((f) => f.group === 'candidate');
    const validField = activeFields.find((f) => f.fieldKey === 'totalValidVotes');
    const rejectedField = activeFields.find((f) => f.fieldKey === 'rejectedBallots');
    const statedField = activeFields.find((f) => f.fieldKey === 'statedTotalVotes');
    const accreditedField = activeFields.find((f) => f.fieldKey === 'accreditedVoters');

    const toNum = (f?: ReviewableExtractedField): number | null => {
      if (!f) return null;
      const draft = draftValues[f.id];
      const raw = draft !== undefined ? draft : f.currentValue;
      if (raw === null || raw === undefined || String(raw).trim() === '') return null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : null;
    };

    const candidateValues = candidateFields.map((cf) => toNum(cf));
    const allCandidatesPresent =
      candidateFields.length > 0 && candidateValues.every((v) => v !== null);
    const candidateSum = allCandidatesPresent
      ? candidateValues.reduce<number>((sum, v) => sum + (v ?? 0), 0)
      : null;

    const statedValid = toNum(validField);
    const rejectedVal = toNum(rejectedField);
    const statedTotal = toNum(statedField);
    const accreditedVal = toNum(accreditedField);

    const validDiff =
      candidateSum !== null && statedValid !== null ? statedValid - candidateSum : null;

    const effectiveValid = statedValid ?? candidateSum;
    const computedBallots =
      effectiveValid !== null && rejectedVal !== null ? effectiveValid + rejectedVal : null;
    const totalDiff =
      computedBallots !== null && statedTotal !== null ? statedTotal - computedBallots : null;

    const ballotBaseForAcc = statedTotal ?? computedBallots;
    const accreditationDiff =
      ballotBaseForAcc !== null && accreditedVal !== null
        ? ballotBaseForAcc - accreditedVal
        : null;

    return {
      candidateSum,
      statedValid,
      validDiff,
      rejectedVal,
      computedBallots,
      statedTotal,
      totalDiff,
      accreditedVal,
      ballotBaseForAcc,
      accreditationDiff,
    };
  }, [session, draftValues]);

  const docClaims = useMemo(() => {
    if (!doc) return [];
    const supersededIds = new Set(
      snapshot.claims.map((c) => c.supersedesClaimId).filter((id): id is string => Boolean(id))
    );
    return snapshot.claims
      .filter((c) => c.documentId === doc.id)
      .map((c) => ({
        ...c,
        isSuperseded: supersededIds.has(c.id),
      }))
      .reverse();
  }, [doc, snapshot.claims]);

  if (!doc) {
    return (
      <div className="surface-card rounded-[8px] p-8 space-y-4">
        <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
          Document Not Found
        </h2>
        <Link
          href="/verification-queue"
          className="inline-flex items-center gap-2 rounded-[6px] bg-[var(--accent-verified)] px-4 py-2 text-xs font-semibold text-[#0A0E13]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Verification Queue</span>
        </Link>
      </div>
    );
  }

  if (!canView) {
    return (
      <div className="surface-card rounded-[8px] p-8 space-y-4 max-w-xl">
        <div className="flex items-center gap-2 text-[var(--accent-critical)]">
          <Lock className="w-5 h-5" />
          <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
            Access Restricted ({doc.accessLevel})
          </h2>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          Your active role ({activeRole}) cannot review this {doc.accessLevel} document. Switch to an authorized role in the header.
        </p>
        <Link
          href="/verification-queue"
          className="inline-flex items-center gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Queue</span>
        </Link>
      </div>
    );
  }

  const queueStage = computeQueueStage(session);
  const selectedField = session?.fields.find((f) => f.id === selectedFieldId) ?? null;

  const handleSubmitR1 = (
    field: ReviewableExtractedField,
    action: 'confirm' | 'edit' | 'accept_as_read' | 'reject'
  ) => {
    setActionFeedback(null);
    const val =
      draftValues[field.id] !== undefined
        ? draftValues[field.id]
        : field.currentValue !== null
        ? String(field.currentValue)
        : '';
    const reason = draftReasons[field.id] ?? '';

    try {
      const outcome = submitFieldReview({
        documentId: doc.id,
        fieldId: field.id,
        action,
        proposedValue: action === 'reject' ? field.currentValue : val,
        reason,
      });
      setActionFeedback({
        type: 'ok',
        message:
          outcome === 'rejected'
            ? `Rejected "${field.label}" and wrote entry to audit chain.`
            : `Reviewer 1 (${activeReviewerName}) recorded "${field.label}". Switch to a second reviewer to confirm.`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'err',
        message: err instanceof Error ? err.message : 'Unable to submit review.',
      });
    }
  };

  const handleSubmitR2 = (
    field: ReviewableExtractedField,
    action: 'confirm' | 'edit' | 'reject'
  ) => {
    setActionFeedback(null);
    const val = r2Inputs[field.id] ?? '';
    const reason = draftReasons[field.id] ?? '';
    try {
      const outcome = submitFieldReview({
        documentId: doc.id,
        fieldId: field.id,
        action,
        proposedValue: action === 'reject' ? field.currentValue : val,
        reason,
      });
      setActionFeedback({
        type: outcome === 'disagreement' ? 'err' : 'ok',
        message:
          outcome === 'confirmed'
            ? `Double-entry confirmed "${field.label}" and appended claim to ledger.`
            : outcome === 'disagreement'
            ? `Disagreement detected on "${field.label}". Escalated to third-reviewer reconciliation.`
            : `Updated "${field.label}".`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'err',
        message: err instanceof Error ? err.message : 'Unable to submit second review.',
      });
    }
  };

  const handleSubmitR3 = (
    field: ReviewableExtractedField,
    action: 'edit' | 'reject'
  ) => {
    setActionFeedback(null);
    const val = r3Inputs[field.id] ?? '';
    const reason = draftReasons[field.id] ?? '';
    try {
      const outcome = submitFieldReview({
        documentId: doc.id,
        fieldId: field.id,
        action,
        proposedValue: action === 'reject' ? field.currentValue : val,
        reason,
      });
      setActionFeedback({
        type: 'ok',
        message:
          outcome === 'confirmed'
            ? `Third reviewer (${activeReviewerName}) adjudicated "${field.label}" as ${val} and committed claim.`
            : `Third reviewer (${activeReviewerName}) rejected "${field.label}".`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'err',
        message: err instanceof Error ? err.message : 'Unable to adjudicate field.',
      });
    }
  };

  const handleCommitCorrection = (field: ReviewableExtractedField) => {
    setActionFeedback(null);
    try {
      correctConfirmedField({
        documentId: doc.id,
        fieldId: field.id,
        newValue: correctionValue,
        reason: correctionReason,
      });
      setCorrectingFieldId(null);
      setCorrectionValue('');
      setCorrectionReason('');
      setActionFeedback({
        type: 'ok',
        message: `Appended superseding claim for "${field.label}" without modifying historical record.`,
      });
    } catch (err) {
      setActionFeedback({
        type: 'err',
        message: err instanceof Error ? err.message : 'Could not supersede claim.',
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb & Reviewer Identity Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href={`/evidence-vault/${doc.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Document Detail</span>
          </Link>
          <span className="text-[var(--border-hairline)]">|</span>
          <Link
            href="/verification-queue"
            className="text-xs font-medium text-[var(--accent-evidence)] hover:underline"
          >
            Verification Queue
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Reviewer Identity Switcher for Double-Entry Simulation */}
          <label
            data-tour="review-double-entry"
            className="inline-flex items-center gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs"
          >
            <Users className="w-3.5 h-3.5 text-[var(--accent-evidence)] shrink-0" />
            <span className="text-[var(--text-muted)]">Active Reviewer:</span>
            <select
              aria-label="Active Reviewer Identity"
              value={activeReviewerName}
              onChange={(e) => {
                const chosen = REVIEWER_PRESETS.find((p) => p.name === e.target.value);
                if (chosen) {
                  setActiveRole(chosen.role);
                  setActiveReviewerName(chosen.name);
                }
              }}
              className="bg-transparent font-medium text-[var(--text-primary)] focus:outline-none"
            >
              {REVIEWER_PRESETS.map((p) => (
                <option key={p.name} value={p.name} className="bg-[var(--bg-surface)]">
                  {p.name} ({p.role})
                </option>
              ))}
            </select>
          </label>

          {canReview && (
            <button
              type="button"
              disabled={extracting}
              onClick={() => void handleRunExtraction()}
              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${extracting ? 'animate-spin' : ''}`} />
              <span>
                {extracting
                  ? 'Extracting...'
                  : session
                  ? 'Re-run Extraction'
                  : 'Extract figures'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Document & Extraction Status Header */}
      <div className="surface-card rounded-[8px] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tabular text-xs font-semibold text-[var(--accent-evidence)]">
              {doc.documentCode} (v{doc.version})
            </span>
            <SourceClassificationBadge classification={doc.sourceClassification} />
            <StatusBadge status={doc.status} />
            <span className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)]">
              Queue Stage: {queueStage}
            </span>
          </div>
          <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
            {doc.locationLabel}
          </h2>
        </div>

        <ChainIntegrityIndicator logs={snapshot.auditLogs} />
      </div>

      {/* Extraction Mode / Fallback Banner */}
      {session && (
        <div
          role="status"
          className="rounded-[8px] border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
          style={{
            borderColor:
              session.extractionMode === 'gemini_vision'
                ? 'var(--accent-verified-border)'
                : 'var(--accent-discrepancy-border)',
            backgroundColor:
              session.extractionMode === 'gemini_vision'
                ? 'var(--accent-verified-bg)'
                : 'var(--accent-discrepancy-bg)',
          }}
        >
          <div className="flex items-start sm:items-center gap-2.5 text-[var(--text-primary)]">
            <Sparkles
              className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0"
              style={{
                color:
                  session.extractionMode === 'gemini_vision'
                    ? 'var(--accent-verified)'
                    : 'var(--accent-discrepancy)',
              }}
            />
            <div>
              <p className="font-semibold">
                {session.extractionMode === 'gemini_vision'
                  ? `AI Vision Extraction (${session.modelLabel})`
                  : `Simulated extraction (${session.modelLabel})`}
              </p>
              {session.fallbackNotice && (
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Fallback reason: {session.fallbackNotice}
                </p>
              )}
            </div>
          </div>

          <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
            Extracted {formatUtcShortDateTime(session.extractedAt)}
          </span>
        </div>
      )}

      {extractError && (
        <div
          role="alert"
          className="rounded-[8px] border border-[var(--accent-critical-border)] bg-[var(--accent-critical-bg)] px-4 py-3 text-xs text-[var(--text-primary)] flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-[var(--accent-critical)] shrink-0" />
          <span>{extractError}</span>
        </div>
      )}

      {actionFeedback && (
        <div
          role="status"
          className="rounded-[8px] border px-4 py-2.5 text-xs flex items-center justify-between gap-3"
          style={{
            borderColor:
              actionFeedback.type === 'ok'
                ? 'var(--accent-verified-border)'
                : 'var(--accent-critical-border)',
            backgroundColor:
              actionFeedback.type === 'ok'
                ? 'var(--accent-verified-bg)'
                : 'var(--accent-critical-bg)',
            color: 'var(--text-primary)',
          }}
        >
          <span>{actionFeedback.message}</span>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="text-[11px] underline text-[var(--text-muted)]"
          >
            Dismiss
          </button>
        </div>
      )}

      {!session ? (
        <div className="surface-card rounded-[8px] p-10 text-center space-y-4">
          <Sparkles className="w-8 h-8 mx-auto text-[var(--accent-evidence)]" />
          <div className="space-y-1 max-w-lg mx-auto">
            <h3 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Ready for AI-Assisted Document Recognition
            </h3>
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              Run vision extraction to detect layout fields, candidate tallies, bounding boxes, and calibrated confidence scores. AI proposes. Humans confirm. Nothing uncertain becomes a result.
            </p>
          </div>
          {canReview ? (
            <button
              type="button"
              disabled={extracting}
              onClick={() => void handleRunExtraction()}
              className="inline-flex items-center gap-2 rounded-[6px] bg-[var(--accent-verified)] px-5 py-2.5 text-xs font-semibold text-[#0A0E13]"
            >
              <Sparkles className="w-4 h-4" />
              <span>{extracting ? 'Running Extraction...' : 'Extract figures'}</span>
            </button>
          ) : (
            <p className="text-xs text-[var(--accent-discrepancy)]">
              {activeRole} has read-only extraction access. Switch to Verification Analyst or Super Administrator to extract or confirm figures.
            </p>
          )}
        </div>
      ) : (
        <>
          {/* Mobile Sticky Tab Switch */}
          <div className="lg:hidden sticky top-14 z-10 bg-[var(--bg-canvas)]/95 backdrop-blur-sm py-2 border-b border-[var(--border-hairline)]">
            <div
              role="tablist"
              aria-label="Review Workspace Panels"
              className="grid grid-cols-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === 'document'}
                onClick={() => setMobileTab('document')}
                className={`rounded-[4px] py-1.5 text-xs font-medium ${
                  mobileTab === 'document'
                    ? 'bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Document & Boxes
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mobileTab === 'fields'}
                onClick={() => setMobileTab('fields')}
                className={`rounded-[4px] py-1.5 text-xs font-medium ${
                  mobileTab === 'fields'
                    ? 'bg-[var(--bg-raised)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                Extracted Fields & Math
              </button>
            </div>
          </div>

          {/* Flagship Split View */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT PANEL: Document Image + Confidence-Colored Bounding Boxes */}
            <section
              data-tour="review-canvas"
              aria-label="Document Bounding Box Overlay Viewer"
              className={`lg:col-span-6 surface-card rounded-[8px] overflow-hidden ${
                mobileTab === 'document' ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 text-[11px]">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Source Document
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--accent-verified)]">
                    <span className="w-2 h-2 rounded-full bg-[var(--accent-verified)]" />
                    &ge;0.85
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--accent-discrepancy)]">
                    <span className="w-2 h-2 rounded-full bg-[var(--accent-discrepancy)]" />
                    0.65 to 0.84
                  </span>
                  <span className="inline-flex items-center gap-1 text-[var(--accent-critical)]">
                    <span className="w-2 h-2 rounded-full bg-[var(--accent-critical)]" />
                    &lt;0.65 / Null
                  </span>
                </div>

                {doc.mimeType !== 'application/pdf' && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.25).toFixed(2))))}
                      aria-label="Zoom out"
                      className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 text-[var(--text-primary)]"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono-tabular text-[11px] text-[var(--text-muted)] w-11 text-center">
                      {Math.round(zoom * 100)}%
                    </span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(2.75, Number((z + 0.25).toFixed(2))))}
                      aria-label="Zoom in"
                      className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 text-[var(--text-primary)]"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setZoom(1);
                        setPan({ x: 0, y: 0 });
                      }}
                      aria-label="Reset zoom and pan"
                      className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-primary)] inline-flex items-center gap-1"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="relative h-[560px] lg:h-[680px] bg-[var(--bg-canvas)] overflow-hidden flex items-center justify-center p-3">
                {!blobUrl ? (
                  <div className="text-center space-y-2 text-xs text-[var(--text-muted)]">
                    <FileText className="w-7 h-7 mx-auto text-[var(--accent-evidence)]" />
                    <p>Loading document artifact...</p>
                  </div>
                ) : doc.mimeType === 'application/pdf' ? (
                  <div className="w-full h-full flex flex-col">
                    <iframe
                      src={blobUrl}
                      title={`${doc.documentCode} PDF preview`}
                      className="w-full flex-1 border-0 bg-white rounded-[4px]"
                    />
                    <p className="text-[11px] text-[var(--text-muted)] pt-2">
                      PDF bounding coordinates are listed beside each extracted field in normalized page units.
                    </p>
                  </div>
                ) : (
                  <div
                    onPointerDown={(e) => {
                      if ((e.target as HTMLElement).closest('button')) return;
                      setDragging(true);
                      dragOrigin.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
                    }}
                    onPointerMove={(e) => {
                      if (!dragging) return;
                      setPan({
                        x: e.clientX - dragOrigin.current.x,
                        y: e.clientY - dragOrigin.current.y,
                      });
                    }}
                    onPointerUp={() => setDragging(false)}
                    onPointerLeave={() => setDragging(false)}
                    className={`w-full h-full flex items-center justify-center select-none ${
                      dragging ? 'cursor-grabbing' : 'cursor-grab'
                    }`}
                  >
                    <div
                      style={{
                        transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                        transition: dragging ? 'none' : 'transform 140ms ease-out',
                      }}
                      className="relative inline-block max-w-full max-h-full"
                    >
                      <img
                        src={blobUrl}
                        alt={`${doc.documentCode} with bounding boxes`}
                        draggable={false}
                        className="block max-w-full max-h-[520px] lg:max-h-[640px] w-auto h-auto rounded-[4px]"
                      />
                      {session.fields.map((field) => {
                        const confStyle = getConfidenceColor(
                          field.confidence,
                          field.aiProposedValue === null
                        );
                        const isSelected = selectedFieldId === field.id;
                        return (
                          <button
                            key={field.id}
                            type="button"
                            onClick={() => selectAndScrollToField(field.id)}
                            aria-label={`Select bounding box for ${field.label}`}
                            title={`${field.label} (${Math.round(field.confidence * 100)}% confidence)`}
                            style={{
                              left: `${field.boundingBox.x * 100}%`,
                              top: `${field.boundingBox.y * 100}%`,
                              width: `${field.boundingBox.width * 100}%`,
                              height: `${field.boundingBox.height * 100}%`,
                              borderColor: confStyle.stroke,
                              backgroundColor: isSelected
                                ? confStyle.bg
                                : 'transparent',
                              boxShadow: isSelected
                                ? `0 0 0 2px ${confStyle.stroke}`
                                : 'none',
                            }}
                            className="absolute border-2 rounded-[2px] transition-all hover:bg-white/10 focus:outline-none"
                          />
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {selectedField && (
                <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[var(--text-primary)]">
                    Selected box: {selectedField.label}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    x:{selectedField.boundingBox.x.toFixed(2)} y:{selectedField.boundingBox.y.toFixed(2)} w:{selectedField.boundingBox.width.toFixed(2)} h:{selectedField.boundingBox.height.toFixed(2)}
                  </span>
                </div>
              )}
            </section>

            {/* RIGHT PANEL: Principle Banner, Live Arithmetic, Review Table & Double-Entry */}
            <div
              className={`lg:col-span-6 space-y-5 ${
                mobileTab === 'fields' ? 'block' : 'hidden lg:block'
              }`}
            >
              {/* Core Human-in-the-loop Principle */}
              <div
                role="note"
                className="rounded-[8px] border border-[var(--accent-evidence-border)] bg-[var(--accent-evidence-bg)] px-4 py-3 flex items-center gap-3"
              >
                <Scale className="w-4 h-4 text-[var(--accent-evidence)] shrink-0" />
                <p className="text-xs font-semibold text-[var(--text-primary)]">
                  AI proposes. Humans confirm. Nothing uncertain becomes a result.
                </p>
              </div>

              {/* Live Arithmetic Validation Card */}
              {arithmeticSummary && (
                <section
                  data-tour="review-arithmetic"
                  aria-label="Live Arithmetic Validation"
                  className="surface-card rounded-[8px] p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
                      <Calculator className="w-4 h-4 text-[var(--accent-evidence)]" />
                      <span>Live Arithmetic Validation</span>
                    </h3>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      Updates as fields are edited
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    {/* Check 1: Candidate Sum vs Total Valid Votes */}
                    <div className="surface-raised rounded-[6px] p-3 space-y-1">
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Candidate Sum vs Valid
                      </p>
                      <p className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                        {arithmeticSummary.candidateSum ?? 'N/A'} vs{' '}
                        {arithmeticSummary.statedValid ?? 'N/A'}
                      </p>
                      {arithmeticSummary.validDiff === null ? (
                        <span className="text-[11px] text-[var(--accent-pending)]">
                          Incomplete values
                        </span>
                      ) : arithmeticSummary.validDiff === 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-verified)]">
                          <CheckCircle2 className="w-3 h-3" />
                          Pass (Diff: 0)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-[var(--accent-critical)]">
                          <XCircle className="w-3 h-3" />
                          Fail (Diff: {arithmeticSummary.validDiff > 0 ? '+' : ''}
                          {arithmeticSummary.validDiff})
                        </span>
                      )}
                    </div>

                    {/* Check 2: Valid + Rejected vs Stated Total */}
                    <div className="surface-raised rounded-[6px] p-3 space-y-1">
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Valid + Rejected vs Total
                      </p>
                      <p className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                        {arithmeticSummary.computedBallots ?? 'N/A'} vs{' '}
                        {arithmeticSummary.statedTotal ?? 'N/A'}
                      </p>
                      {arithmeticSummary.totalDiff === null ? (
                        <span className="text-[11px] text-[var(--accent-pending)]">
                          Incomplete values
                        </span>
                      ) : arithmeticSummary.totalDiff === 0 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--accent-verified)]">
                          <CheckCircle2 className="w-3 h-3" />
                          Pass (Diff: 0)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-[var(--accent-critical)]">
                          <XCircle className="w-3 h-3" />
                          Fail (Diff: {arithmeticSummary.totalDiff > 0 ? '+' : ''}
                          {arithmeticSummary.totalDiff})
                        </span>
                      )}
                    </div>

                    {/* Check 3: Votes Cast vs Accredited */}
                    <div className="surface-raised rounded-[6px] p-3 space-y-1">
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Total Votes vs Accredited
                      </p>
                      <p className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                        {arithmeticSummary.ballotBaseForAcc ?? 'N/A'} vs{' '}
                        {arithmeticSummary.accreditedVal ?? 'N/A'}
                      </p>
                      {arithmeticSummary.accreditationDiff === null ? (
                        <span className="text-[11px] text-[var(--accent-pending)]">
                          Incomplete values
                        </span>
                      ) : arithmeticSummary.accreditationDiff <= 0 ? (
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-[var(--accent-verified)]">
                          <CheckCircle2 className="w-3 h-3" />
                          Pass (Margin: {arithmeticSummary.accreditationDiff})
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-[11px] font-semibold text-[var(--accent-critical)]">
                          <ShieldAlert className="w-3 h-3" />
                          Fail (Excess: +{arithmeticSummary.accreditationDiff})
                        </span>
                      )}
                    </div>
                  </div>
                </section>
              )}

              {/* Editable Extracted Fields & Double-Entry Review Table */}
              <section
                data-tour="review-fields-table"
                aria-label="Extracted Fields Review Table"
                className="surface-card rounded-[8px] overflow-hidden"
              >
                <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] inline-flex items-center">
                      <span>Extracted Fields ({session.fields.length})</span>
                      <TermTooltip termId="claim" />
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Two distinct reviewers must agree before a field becomes Confirmed.
                    </p>
                  </div>
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {session.fields.filter((f) => f.status === 'Confirmed').length}/
                    {session.fields.filter((f) => f.status !== 'Rejected').length} Confirmed
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)] bg-[var(--bg-canvas)]/40">
                        <th className="py-2.5 px-3 font-medium">
                          <span className="inline-flex items-center">
                            Field &amp; Confidence
                            <TermTooltip termId="confidence" />
                          </span>
                        </th>
                        <th className="py-2.5 px-3 font-medium">
                          <span className="inline-flex items-center">
                            Status &amp; Double-Entry
                            <TermTooltip termId="double-entry" />
                          </span>
                        </th>
                        <th className="py-2.5 px-3 font-medium">Review Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)]">
                      {session.fields.map((field) => {
                        const isSelected = selectedFieldId === field.id;
                        const confColor = getConfidenceColor(
                          field.confidence,
                          field.aiProposedValue === null
                        );
                        const draftVal =
                          draftValues[field.id] !== undefined
                            ? draftValues[field.id]
                            : field.currentValue !== null
                            ? String(field.currentValue)
                            : '';
                        const valueChangedFromAi =
                          draftVal.trim() !==
                          (field.aiProposedValue === null ? '' : String(field.aiProposedValue));
                        const sameAsR1 =
                          Boolean(field.reviewer1) &&
                          field.reviewer1?.reviewerName.toLowerCase() ===
                            activeReviewerName.toLowerCase();
                        const sameAsR1OrR2 =
                          (Boolean(field.reviewer1) &&
                            field.reviewer1?.reviewerName.toLowerCase() ===
                              activeReviewerName.toLowerCase()) ||
                          (Boolean(field.reviewer2) &&
                            field.reviewer2?.reviewerName.toLowerCase() ===
                              activeReviewerName.toLowerCase());

                        return (
                          <tr
                            key={field.id}
                            ref={(el) => {
                              rowRefs.current[field.id] = el;
                            }}
                            onClick={() => setSelectedFieldId(field.id)}
                            className={`align-top transition-colors ${
                              isSelected
                                ? 'bg-[var(--accent-evidence-bg)]/50'
                                : 'hover:bg-[var(--bg-raised)]/40'
                            }`}
                          >
                            {/* Col 1: Field Name + Confidence Meter + Box link */}
                            <td className="py-3 px-3 min-w-[175px] space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-medium text-[var(--text-primary)]">
                                  {field.label}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    locateBoxOnDocument(field.id);
                                  }}
                                  title="Highlight bounding box on document"
                                  className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-1.5 py-0.5 text-[10px] text-[var(--accent-evidence)] hover:underline shrink-0"
                                >
                                  <Crosshair className="w-3 h-3" />
                                  <span>Box</span>
                                </button>
                              </div>

                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[10px]">
                                  <span className="text-[var(--text-muted)]">
                                    AI: {field.aiProposedValue === null ? 'Null (illegible)' : field.aiProposedValue}
                                  </span>
                                  <span
                                    className="font-mono-tabular font-semibold"
                                    style={{ color: confColor.stroke }}
                                  >
                                    {Math.round(field.confidence * 100)}%
                                  </span>
                                </div>
                                <div className="h-1.5 w-full rounded-full bg-[var(--bg-canvas)] overflow-hidden">
                                  <div
                                    className="h-full rounded-full transition-all"
                                    style={{
                                      width: `${Math.round(field.confidence * 100)}%`,
                                      backgroundColor: confColor.stroke,
                                    }}
                                  />
                                </div>
                              </div>
                            </td>

                            {/* Col 2: Status & Reviewer Ledger */}
                            <td className="py-3 px-3 min-w-[165px] space-y-1.5">
                              <FieldStatusChip status={field.status} />

                              <div className="text-[10px] text-[var(--text-muted)] space-y-0.5">
                                <p>
                                  R1:{' '}
                                  {field.reviewer1 ? (
                                    <span className="text-[var(--text-primary)] font-mono-tabular">
                                      {field.reviewer1.reviewerName} (
                                      {field.reviewer1.action === 'reject'
                                        ? 'Rejected'
                                        : field.reviewer1.value}
                                      )
                                    </span>
                                  ) : (
                                    <span>Pending</span>
                                  )}
                                </p>
                                <p>
                                  R2:{' '}
                                  {field.reviewer2 ? (
                                    <span className="text-[var(--text-primary)] font-mono-tabular">
                                      {field.reviewer2.reviewerName} (
                                      {field.reviewer2.action === 'reject'
                                        ? 'Rejected'
                                        : field.reviewer2.value}
                                      )
                                    </span>
                                  ) : field.reviewer1 && field.status !== 'Rejected' ? (
                                    <span className="text-[var(--accent-evidence)]">
                                      Awaiting 2nd reviewer
                                    </span>
                                  ) : (
                                    <span>Pending</span>
                                  )}
                                </p>
                                {field.reviewer3 && (
                                  <p>
                                    R3:{' '}
                                    <span className="text-[var(--accent-verified)] font-mono-tabular">
                                      {field.reviewer3.reviewerName} ({field.reviewer3.value})
                                    </span>
                                  </p>
                                )}
                                {field.committedClaimId && (
                                  <p className="font-mono-tabular text-[var(--accent-verified)]">
                                    Claim: {field.committedClaimId}
                                  </p>
                                )}
                              </div>
                            </td>

                            {/* Col 3: Action Controls */}
                            <td className="py-3 px-3 min-w-[235px]">
                              {!canReview ? (
                                <p className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
                                  {field.currentValue ?? 'Null'}
                                </p>
                              ) : field.status === 'Rejected' ? (
                                <p className="text-[11px] text-[var(--accent-critical)]">
                                  Field rejected from tally.
                                </p>
                              ) : field.status === 'Confirmed' ? (
                                /* Confirmed State + Superseding Correction Control */
                                <div className="space-y-2">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
                                      {field.currentValue}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setCorrectingFieldId(
                                          correctingFieldId === field.id ? null : field.id
                                        );
                                        setCorrectionValue(
                                          field.currentValue !== null
                                            ? String(field.currentValue)
                                            : ''
                                        );
                                        setCorrectionReason('');
                                      }}
                                      className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 py-1 text-[10px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-evidence)]"
                                    >
                                      <Edit3 className="w-3 h-3" />
                                      <span>Correct</span>
                                    </button>
                                  </div>

                                  {correctingFieldId === field.id && (
                                    <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 space-y-2">
                                      <p className="text-[10px] font-semibold text-[var(--accent-evidence)]">
                                        Append Superseding Claim (Written reason required)
                                      </p>
                                      <input
                                        type={field.valueType === 'number' ? 'number' : 'text'}
                                        value={correctionValue}
                                        onChange={(e) => setCorrectionValue(e.target.value)}
                                        aria-label={`New corrected value for ${field.label}`}
                                        className="w-full rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 font-mono-tabular text-xs text-[var(--text-primary)]"
                                      />
                                      <input
                                        type="text"
                                        value={correctionReason}
                                        onChange={(e) => setCorrectionReason(e.target.value)}
                                        placeholder="Written reason for correction..."
                                        aria-label="Correction reason"
                                        className="w-full rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-primary)]"
                                      />
                                      <div className="flex justify-end gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => setCorrectingFieldId(null)}
                                          className="rounded-[4px] px-2 py-1 text-[10px] text-[var(--text-muted)]"
                                        >
                                          Cancel
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleCommitCorrection(field)}
                                          className="rounded-[4px] bg-[var(--accent-verified)] px-2.5 py-1 text-[10px] font-semibold text-[#0A0E13]"
                                        >
                                          Commit Correction
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ) : field.needsThirdReviewer ? (
                                /* Reconciliation Panel (Disagreement between R1 & R2) */
                                <div className="rounded-[6px] border border-[var(--accent-critical-border)] bg-[var(--accent-critical-bg)] p-2.5 space-y-2">
                                  <p className="text-[11px] font-semibold text-[var(--accent-critical)] flex items-center gap-1.5">
                                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                                    <span>Reconciliation Required (R1 vs R2 Disagreement)</span>
                                  </p>
                                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                                    <div className="rounded-[4px] bg-[var(--bg-surface)] p-1.5 border border-[var(--border-hairline)]">
                                      <span className="text-[var(--text-muted)] block">
                                        {field.reviewer1?.reviewerName}
                                      </span>
                                      <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                                        {field.reviewer1?.action === 'reject'
                                          ? 'REJECTED'
                                          : field.reviewer1?.value}
                                      </span>
                                    </div>
                                    <div className="rounded-[4px] bg-[var(--bg-surface)] p-1.5 border border-[var(--border-hairline)]">
                                      <span className="text-[var(--text-muted)] block">
                                        {field.reviewer2?.reviewerName}
                                      </span>
                                      <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                                        {field.reviewer2?.action === 'reject'
                                          ? 'REJECTED'
                                          : field.reviewer2?.value}
                                      </span>
                                    </div>
                                  </div>

                                  {sameAsR1OrR2 ? (
                                    <p className="text-[10px] text-[var(--accent-discrepancy)]">
                                      Switch Active Reviewer above to a third reviewer (e.g. Prof. Samuel Osei) to adjudicate.
                                    </p>
                                  ) : (
                                    <div className="space-y-1.5">
                                      <input
                                        type={field.valueType === 'number' ? 'number' : 'text'}
                                        value={r3Inputs[field.id] ?? ''}
                                        onChange={(e) =>
                                          setR3Inputs((prev) => ({
                                            ...prev,
                                            [field.id]: e.target.value,
                                          }))
                                        }
                                        placeholder="Final adjudicated value..."
                                        className="w-full rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 font-mono-tabular text-xs text-[var(--text-primary)]"
                                      />
                                      <input
                                        type="text"
                                        value={draftReasons[field.id] ?? ''}
                                        onChange={(e) =>
                                          setDraftReasons((prev) => ({
                                            ...prev,
                                            [field.id]: e.target.value,
                                          }))
                                        }
                                        placeholder="Required adjudication reason..."
                                        className="w-full rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-primary)]"
                                      />
                                      <div className="flex flex-wrap gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleSubmitR3(field, 'edit')}
                                          className="rounded-[4px] bg-[var(--accent-verified)] px-2.5 py-1 text-[10px] font-semibold text-[#0A0E13]"
                                        >
                                          Adjudicate & Confirm (R3)
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleSubmitR3(field, 'reject')}
                                          className="rounded-[4px] border border-[var(--accent-critical-border)] px-2 py-1 text-[10px] text-[var(--accent-critical)]"
                                        >
                                          Reject
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ) : field.reviewer1 && !field.reviewer2 ? (
                                /* Reviewer 2 Independent Double-Entry Panel */
                                <div className="space-y-2">
                                  {sameAsR1 ? (
                                    <div className="rounded-[6px] border border-[var(--accent-evidence-border)] bg-[var(--accent-evidence-bg)] p-2 text-[10px] text-[var(--text-primary)]">
                                      Entered by {field.reviewer1.reviewerName}. Switch Active Reviewer above (e.g. Halima Bello) for independent Reviewer 2 verification.
                                    </div>
                                  ) : (
                                    <div className="space-y-1.5">
                                      <div className="flex items-center gap-1.5">
                                        <input
                                          type={field.valueType === 'number' ? 'number' : 'text'}
                                          value={r2Inputs[field.id] ?? ''}
                                          onChange={(e) =>
                                            setR2Inputs((prev) => ({
                                              ...prev,
                                              [field.id]: e.target.value,
                                            }))
                                          }
                                          placeholder="R2 independent reading..."
                                          aria-label={`Reviewer 2 reading for ${field.label}`}
                                          className="flex-1 rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 font-mono-tabular text-xs text-[var(--text-primary)]"
                                        />
                                        {field.currentValue !== null && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setR2Inputs((prev) => ({
                                                ...prev,
                                                [field.id]: String(field.currentValue),
                                              }))
                                            }
                                            title="Populate with visible sheet reading"
                                            className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-2 py-1 text-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                          >
                                            Fill
                                          </button>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleSubmitR2(field, 'confirm')}
                                          className="inline-flex items-center gap-1 rounded-[4px] bg-[var(--accent-verified)] px-2.5 py-1 text-[10px] font-semibold text-[#0A0E13]"
                                        >
                                          <UserCheck className="w-3 h-3" />
                                          <span>Submit R2 Entry</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleSubmitR2(field, 'reject')}
                                          className="rounded-[4px] border border-[var(--accent-critical-border)] px-2 py-1 text-[10px] text-[var(--accent-critical)]"
                                        >
                                          Reject
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                /* Reviewer 1 Entry (With < 0.85 Confidence Enforcement) */
                                <div className="space-y-1.5">
                                  <input
                                    type={field.valueType === 'number' ? 'number' : 'text'}
                                    value={draftVal}
                                    onChange={(e) =>
                                      setDraftValues((prev) => ({
                                        ...prev,
                                        [field.id]: e.target.value,
                                      }))
                                    }
                                    placeholder={
                                      field.aiProposedValue === null
                                        ? 'Illegible: enter human reading...'
                                        : 'Edit or confirm value...'
                                    }
                                    aria-label={`Reviewer 1 value for ${field.label}`}
                                    className="w-full rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 font-mono-tabular text-xs text-[var(--text-primary)]"
                                  />

                                  {(field.requiresHumanResolution || valueChangedFromAi) && (
                                    <input
                                      type="text"
                                      value={draftReasons[field.id] ?? ''}
                                      onChange={(e) =>
                                        setDraftReasons((prev) => ({
                                          ...prev,
                                          [field.id]: e.target.value,
                                        }))
                                      }
                                      placeholder={
                                        field.requiresHumanResolution
                                          ? 'Reason required to Accept as read...'
                                          : 'Optional note for edit...'
                                      }
                                      aria-label={`Review reason for ${field.label}`}
                                      className="w-full rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-[11px] text-[var(--text-primary)]"
                                    />
                                  )}

                                  {field.requiresHumanResolution && (
                                    <p className="text-[10px] text-[var(--accent-discrepancy)]">
                                      Below 0.85 confidence: edit value or Accept as read with a written reason.
                                    </p>
                                  )}

                                  <div className="flex flex-wrap gap-1.5">
                                    {!field.requiresHumanResolution && !valueChangedFromAi && (
                                      <button
                                        type="button"
                                        onClick={() => handleSubmitR1(field, 'confirm')}
                                        className="rounded-[4px] bg-[var(--accent-verified)] px-2.5 py-1 text-[10px] font-semibold text-[#0A0E13]"
                                      >
                                        Confirm (R1)
                                      </button>
                                    )}

                                    {valueChangedFromAi && (
                                      <button
                                        type="button"
                                        onClick={() => handleSubmitR1(field, 'edit')}
                                        className="rounded-[4px] bg-[var(--accent-evidence)] px-2.5 py-1 text-[10px] font-semibold text-[#0A0E13]"
                                      >
                                        Save Edit (R1)
                                      </button>
                                    )}

                                    {field.requiresHumanResolution &&
                                      !valueChangedFromAi &&
                                      field.aiProposedValue !== null && (
                                        <button
                                          type="button"
                                          onClick={() => handleSubmitR1(field, 'accept_as_read')}
                                          className="rounded-[4px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] px-2.5 py-1 text-[10px] font-semibold text-[var(--accent-discrepancy)]"
                                        >
                                          Accept as read (R1)
                                        </button>
                                      )}

                                    <button
                                      type="button"
                                      onClick={() => handleSubmitR1(field, 'reject')}
                                      className="rounded-[4px] border border-[var(--accent-critical-border)] px-2 py-1 text-[10px] text-[var(--accent-critical)]"
                                    >
                                      Reject
                                    </button>
                                  </div>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Append-Only Claims Committed from this Document */}
              <section className="surface-card rounded-[8px] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-2">
                    <GitCommitHorizontal className="w-4 h-4 text-[var(--accent-verified)]" />
                    <span>Append-Only Claims Linked to {doc.documentCode} ({docClaims.length})</span>
                  </h3>
                  <Link
                    href="/audit-log"
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-evidence)] hover:underline"
                  >
                    <Eye className="w-3 h-3" />
                    <span>View Audit Chain</span>
                  </Link>
                </div>

                {docClaims.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    No confirmed numeric claims have been committed from this document yet. Double-confirm a figure above to append a claim.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {docClaims.map((claim) => (
                      <div
                        key={claim.id}
                        className={`rounded-[6px] border p-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
                          claim.isSuperseded
                            ? 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] opacity-65'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-raised)]'
                        }`}
                      >
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                              {claim.id}
                            </span>
                            <span className="text-[var(--text-muted)]">
                              {claim.candidateId ?? claim.field}
                            </span>
                            {claim.supersedesClaimId && (
                              <span className="text-[10px] text-[var(--accent-evidence)]">
                                supersedes {claim.supersedesClaimId}
                              </span>
                            )}
                            {claim.isSuperseded && (
                              <span className="text-[10px] text-[var(--accent-discrepancy)]">
                                Superseded
                              </span>
                            )}
                          </div>
                          {claim.correctionReason && (
                            <p className="text-[11px] text-[var(--text-muted)]">
                              Reason: {claim.correctionReason}
                            </p>
                          )}
                          {claim.boundingBox && (
                            <p className="font-mono-tabular text-[10px] text-[var(--text-muted)]">
                              Source box: ({claim.boundingBox.x.toFixed(2)}, {claim.boundingBox.y.toFixed(2)})
                            </p>
                          )}
                        </div>

                        <span className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
                          {formatNumberEn(claim.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
