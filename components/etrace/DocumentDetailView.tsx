'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileText,
  Fingerprint,
  GitBranch,
  Lock,
  Maximize2,
  Plus,
  RefreshCw,
  RotateCw,
  ShieldAlert,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useETrace } from './Providers';
import { runDocumentExtraction } from '@/lib/data/extractClient';
import { computeQueueStage } from '@/lib/data/extraction';
import {
  formatNumberEn,
  formatUtcDateTime,
  formatUtcShortDateTime,
} from '@/lib/data/format';
import {
  AccessLevelBadge,
  ChainIntegrityIndicator,
  FingerprintDisclaimerBanner,
  HashChip,
  SourceClassificationBadge,
  StatusBadge,
} from './ui';
import { UploadEvidenceDrawer } from './UploadEvidenceDrawer';
import { TermTooltip } from './TermTooltip';
import { getVaultBlob } from '@/lib/data/blobStore';
import { computeFileSha256 } from '@/lib/data/crypto';
import { canRoleAccessDocument } from '@/lib/data/repository';
import {
  canPerformAction,
  redactCollectorName,
  redactTextPII,
} from '@/lib/auth/permissions';
import { VerificationStatus } from '@/lib/data/types';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentDetailView({ documentId }: { documentId: string }) {
  const router = useRouter();
  const {
    snapshot,
    activeRole,
    activeReviewerName,
    isHydrated,
    setInspectedUnitId,
    updateDocumentStatus,
    recordFingerprintVerification,
    logDocumentAction,
    saveReviewSession,
    redactEvidence,
  } = useETrace();

  const doc = useMemo(
    () => snapshot.documents.find((d) => d.id === documentId),
    [snapshot.documents, documentId]
  );

  const reviewSession = snapshot.reviewSessions[documentId];
  const [extracting, setExtracting] = useState(false);

  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [blobMissing, setBlobMissing] = useState(false);

  // Interactive image viewer state (zoom, pan, rotate)
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragOrigin = useRef({ x: 0, y: 0 });

  // Live fingerprint re-verification state
  const [verifying, setVerifying] = useState(false);
  const [redactOpen, setRedactOpen] = useState(false);
  const [redactReason, setRedactReason] = useState('');
  const [redactError, setRedactError] = useState<string | null>(null);
  const [redacting, setRedacting] = useState(false);
  const [verifyOutput, setVerifyOutput] = useState<{
    result: 'match' | 'mismatch';
    computedHash: string;
    checkedAt: string;
  } | null>(null);

  // Version upload drawer
  const [versionDrawerOpen, setVersionDrawerOpen] = useState(false);

  // Status update note
  const [statusNote, setStatusNote] = useState('');
  const viewedLoggedRef = useRef<string | null>(null);

  const canView = doc ? canRoleAccessDocument(activeRole, doc.accessLevel) : false;

  // Load IndexedDB blob and log DOCUMENT_VIEWED once
  useEffect(() => {
    if (!doc || !canView || !isHydrated) return;

    let active = true;
    let objectUrl: string | null = null;

    getVaultBlob(doc.id, doc.sha256Hash).then((blob) => {
      if (!active) return;
      if (!blob) {
        setBlobMissing(true);
        return;
      }
      setBlobMissing(false);
      objectUrl = URL.createObjectURL(blob);
      setBlobUrl(objectUrl);
    });

    if (viewedLoggedRef.current !== doc.id) {
      viewedLoggedRef.current = doc.id;
      logDocumentAction(doc.id, 'DOCUMENT_VIEWED');
    }

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [doc, canView, isHydrated, logDocumentAction]);

  const versionChain = useMemo(() => {
    if (!doc) return [];
    return snapshot.documents
      .filter((d) => d.slotKey === doc.slotKey && d.status !== 'duplicate')
      .sort((a, b) => a.version - b.version);
  }, [doc, snapshot.documents]);

  const duplicateOriginal = useMemo(() => {
    if (!doc?.duplicateOfDocumentId) return undefined;
    return snapshot.documents.find((d) => d.id === doc.duplicateOfDocumentId);
  }, [doc, snapshot.documents]);

  const linkedClaims = useMemo(() => {
    if (!doc) return [];
    return snapshot.claims.filter((c) => c.documentId === doc.id);
  }, [doc, snapshot.claims]);

  const docAuditTrail = useMemo(() => {
    if (!doc) return [];
    return snapshot.auditLogs.filter((a) => a.targetId === doc.id);
  }, [doc, snapshot.auditLogs]);

  if (!doc) {
    return (
      <div className="surface-card rounded-[8px] p-8 space-y-4">
        <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
          Document Not Found
        </h2>
        <p className="text-xs text-[var(--text-muted)]">
          No evidence artifact with ID {documentId} exists in the current vault snapshot.
        </p>
        <Link
          href="/evidence-vault"
          className="inline-flex items-center gap-2 rounded-[6px] bg-[var(--accent-verified)] px-4 py-2 text-xs font-semibold text-[#0A0E13]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Evidence Vault</span>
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
        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
          Document {doc.documentCode} carries an access level of {doc.accessLevel}. Your active demo role ({activeRole}) does not permit viewing this artifact. Switch to an authorized role in the top bar to inspect it.
        </p>
        <Link
          href="/evidence-vault"
          className="inline-flex items-center gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Evidence Vault</span>
        </Link>
      </div>
    );
  }

  const handleReverifyFingerprint = async () => {
    setVerifying(true);
    const blob = await getVaultBlob(doc.id, doc.sha256Hash);
    if (!blob) {
      setVerifyOutput({
        result: 'mismatch',
        computedHash: 'BLOB_NOT_FOUND_IN_INDEXEDDB',
        checkedAt: new Date().toISOString(),
      });
      recordFingerprintVerification(doc.id, 'mismatch');
      setVerifying(false);
      return;
    }

    const computedHash = await computeFileSha256(blob);
    const result: 'match' | 'mismatch' =
      computedHash.toLowerCase() === doc.sha256Hash.toLowerCase() ? 'match' : 'mismatch';

    setVerifyOutput({
      result,
      computedHash,
      checkedAt: new Date().toISOString(),
    });
    recordFingerprintVerification(doc.id, result);
    setVerifying(false);
  };

  const handleDownload = async () => {
    const blob = await getVaultBlob(doc.id, doc.sha256Hash);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.fileName;
    a.click();
    URL.revokeObjectURL(url);
    logDocumentAction(doc.id, 'DOCUMENT_DOWNLOADED');
  };

  const canModifyStatus = canPerformAction(activeRole, 'review_extraction');
  const canRunExtraction = canPerformAction(activeRole, 'review_extraction');
  const canUploadNewVersion = canPerformAction(activeRole, 'upload_evidence');

  const getCandidateLabel = (id?: string) => {
    if (!id) return 'Summary Field';
    const c = snapshot.candidates.find((cand) => cand.id === id);
    return c ? `${c.fullName} (${c.partyCode})` : id;
  };

  const handleExtractFigures = async () => {
    setExtracting(true);
    try {
      const nextSession = await runDocumentExtraction({
        doc,
        snapshot,
        assigneeName: activeReviewerName,
      });
      saveReviewSession(nextSession);
      router.push(`/evidence-vault/${doc.id}/review`);
    } finally {
      setExtracting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/evidence-vault"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>All Evidence Artifacts</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2.5">
          {canRunExtraction && (
            reviewSession ? (
              <Link
                href={`/evidence-vault/${doc.id}/review`}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-evidence-border)] bg-[var(--accent-evidence-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-evidence)] hover:opacity-90"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Open Review Workspace ({computeQueueStage(reviewSession)})</span>
              </Link>
            ) : (
              <button
                type="button"
                disabled={extracting}
                onClick={() => void handleExtractFigures()}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-evidence-border)] bg-[var(--accent-evidence-bg)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-evidence)] hover:opacity-90"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{extracting ? 'Extracting figures...' : 'Extract figures'}</span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => void handleDownload()}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Original</span>
          </button>

          {canUploadNewVersion && (
            <button
              type="button"
              onClick={() => setVersionDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] px-3.5 py-1.5 text-xs font-semibold text-[#0A0E13]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Upload Version {versionChain.length + 1}</span>
            </button>
          )}
        </div>
      </div>

      {/* Document Summary Header */}
      <div className="surface-card rounded-[8px] p-5 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono-tabular text-sm font-semibold text-[var(--accent-evidence)]">
              {doc.documentCode}
            </span>
            <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
              Version {doc.version}
            </span>
            <SourceClassificationBadge classification={doc.sourceClassification} />
            <AccessLevelBadge level={doc.accessLevel} />
            <StatusBadge status={doc.status} />
          </div>
          <h2 className="font-serif-display text-2xl sm:text-3xl text-[var(--text-primary)]">
            {doc.locationLabel}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            {doc.category} · {doc.sourceOrganization} · Collector: {redactCollectorName(doc.collectorName, activeRole)}
          </p>
        </div>

        <HashChip hash={doc.sha256Hash} label="SHA-256" />
      </div>

      {duplicateOriginal && (
        <div className="rounded-[8px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[var(--text-primary)]">
            <AlertTriangle className="w-4 h-4 text-[var(--accent-discrepancy)] shrink-0" />
            <span>
              This record is marked as a duplicate hash submission matching{' '}
              <strong className="font-mono-tabular">{duplicateOriginal.documentCode}</strong>.
            </span>
          </div>
          <Link
            href={`/evidence-vault/${duplicateOriginal.id}`}
            className="font-semibold text-[var(--accent-evidence)] hover:underline"
          >
            Inspect Original Record →
          </Link>
        </div>
      )}

      {/* Main 12-Col Layout: Large Viewer (7 cols) + Forensic Panels (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Large Interactive Document Viewer */}
        <section
          aria-label="Document Artifact Viewer"
          className="lg:col-span-7 surface-card rounded-[8px] overflow-hidden"
        >
          <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono-tabular text-xs text-[var(--text-primary)] truncate">
              {doc.fileName} ({formatBytes(doc.fileSizeBytes)})
            </span>

            {doc.mimeType !== 'application/pdf' && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  aria-label="Zoom out"
                  className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-primary)]"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono-tabular text-[11px] text-[var(--text-muted)] w-12 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.25).toFixed(2))))}
                  aria-label="Zoom in"
                  className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-primary)]"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  aria-label="Rotate 90 degrees"
                  className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-primary)]"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setRotation(0);
                    setPan({ x: 0, y: 0 });
                  }}
                  aria-label="Reset view"
                  className="rounded-[4px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-[var(--text-primary)] inline-flex items-center gap-1"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            )}
          </div>

          <div className="relative h-[520px] sm:h-[600px] bg-[var(--bg-canvas)] overflow-hidden flex items-center justify-center">
            {blobMissing ? (
              <div className="p-6 text-center space-y-2 text-xs text-[var(--text-muted)]">
                <FileText className="w-8 h-8 mx-auto text-[var(--accent-discrepancy)]" />
                <p>Binary file blob was not found in IndexedDB for this record.</p>
              </div>
            ) : !blobUrl ? (
              <p className="text-xs text-[var(--text-muted)]">Loading artifact from IndexedDB...</p>
            ) : doc.mimeType === 'application/pdf' ? (
              <iframe
                src={blobUrl}
                title={`${doc.documentCode} PDF viewer`}
                className="w-full h-full border-0 bg-white"
              />
            ) : (
              <div
                onPointerDown={(e) => {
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
                <img
                  src={blobUrl}
                  alt={`${doc.documentCode} primary artifact`}
                  draggable={false}
                  style={{
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                    transition: dragging ? 'none' : 'transform 140ms ease-out',
                  }}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            )}
          </div>
        </section>

        {/* Right Side Panels */}
        <div className="lg:col-span-5 space-y-5">
          {/* Fingerprint Panel */}
          <section className="surface-card rounded-[8px] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <Fingerprint className="w-4 h-4 text-[var(--accent-verified)]" />
                <span>Cryptographic Fingerprint</span>
                <TermTooltip termId="sha256" />
              </h3>
              <button
                type="button"
                disabled={verifying}
                onClick={() => void handleReverifyFingerprint()}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
                <span>{verifying ? 'Hashing...' : 'Re-verify fingerprint'}</span>
              </button>
            </div>

            {doc.redactedAt && (
              <div role="status" className="rounded-[6px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] p-3 text-xs text-[var(--text-primary)]">
                <p className="font-semibold">File permanently redacted</p>
                <p className="mt-0.5">Removed on {doc.redactedAt.slice(0, 10)}. The fingerprint and audit trail remain. Reason: {doc.redactionReason}</p>
              </div>
            )}
            {!doc.redactedAt && activeRole === 'Super Administrator' && (
              <div className="rounded-[6px] border border-[var(--border-hairline)] p-3 text-xs">
                {!redactOpen ? (
                  <button type="button" onClick={() => setRedactOpen(true)} className="font-semibold text-[var(--accent-discrepancy)]">
                    Redact this file (permanent)
                  </button>
                ) : (
                  <div className="space-y-2">
                    <p className="text-[var(--text-primary)]">
                      This permanently deletes the file from the server and from every device that syncs. The fingerprint and a log entry stay. It cannot be undone.
                    </p>
                    <textarea
                      value={redactReason}
                      onChange={(e) => setRedactReason(e.target.value)}
                      aria-label="Reason for redaction"
                      placeholder="Reason (for example: photo shows a reporter's face)"
                      className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-2"
                      rows={2}
                    />
                    {redactError && <p role="alert" className="text-red-700">{redactError}</p>}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={redacting || redactReason.trim().length < 5}
                        onClick={async () => {
                          setRedacting(true);
                          setRedactError(null);
                          const err = await redactEvidence(doc.id, redactReason.trim());
                          setRedacting(false);
                          if (err) setRedactError(err);
                          else setRedactOpen(false);
                        }}
                        className="rounded-[6px] bg-[var(--accent-discrepancy)] px-3 py-1.5 font-semibold text-white disabled:opacity-40"
                      >
                        {redacting ? 'Redacting…' : 'Permanently redact'}
                      </button>
                      <button type="button" onClick={() => setRedactOpen(false)} className="px-3 py-1.5 text-[var(--text-muted)]">
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="surface-raised rounded-[6px] p-3 space-y-1.5">
              <p className="text-[11px] text-[var(--text-muted)]">Registered SHA-256 Digest</p>
              <p className="font-mono-tabular text-[11px] break-all text-[var(--text-primary)]">
                {doc.sha256Hash}
              </p>
            </div>

            {verifyOutput && (
              <div
                role="status"
                className="rounded-[6px] border p-3 space-y-1.5 text-xs"
                style={{
                  color:
                    verifyOutput.result === 'match'
                      ? 'var(--accent-verified)'
                      : 'var(--accent-critical)',
                  backgroundColor:
                    verifyOutput.result === 'match'
                      ? 'var(--accent-verified-bg)'
                      : 'var(--accent-critical-bg)',
                  borderColor:
                    verifyOutput.result === 'match'
                      ? 'var(--accent-verified-border)'
                      : 'var(--accent-critical-border)',
                }}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {verifyOutput.result === 'match' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {verifyOutput.result === 'match'
                      ? 'Match: Stored IndexedDB file matches registered SHA-256 digest.'
                      : 'Mismatch: Stored file digest differs from registered SHA-256.'}
                  </span>
                </div>
                <p className="font-mono-tabular text-[10px] break-all text-[var(--text-primary)]">
                  Computed: {verifyOutput.computedHash}
                </p>
              </div>
            )}

            <FingerprintDisclaimerBanner />
          </section>

          {/* Metadata & Status Panel */}
          <section className="surface-card rounded-[8px] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Document Metadata
            </h3>
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-[var(--text-muted)]">Document ID</dt>
                <dd className="font-mono-tabular font-semibold text-[var(--text-primary)] mt-0.5">
                  {doc.documentCode}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Category</dt>
                <dd className="text-[var(--text-primary)] mt-0.5">{doc.category}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Source Organisation</dt>
                <dd className="text-[var(--text-primary)] mt-0.5">{doc.sourceOrganization}</dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Collector</dt>
                <dd className="text-[var(--text-primary)] mt-0.5">
                  {redactCollectorName(doc.collectorName, activeRole)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Registered At</dt>
                <dd className="font-mono-tabular text-[var(--text-primary)] mt-0.5">
                  {formatUtcDateTime(doc.uploadedAt)}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--text-muted)]">Original Date (if reliably available)</dt>
                <dd className="font-mono-tabular text-[var(--text-primary)] mt-0.5">
                  {doc.originalCreatedAt
                    ? formatUtcDateTime(doc.originalCreatedAt)
                    : 'Not recorded'}
                </dd>
              </div>
            </dl>

            {doc.notes && (
              <p className="text-xs text-[var(--text-muted)] pt-2 border-t border-[var(--border-hairline)] leading-relaxed">
                {redactTextPII(doc.notes, activeRole)}
              </p>
            )}

            {canModifyStatus && (
              <div className="pt-3 border-t border-[var(--border-hairline)] space-y-2.5">
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  Update Verification Status (Logged to Audit Chain)
                </p>
                <input
                  type="text"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Optional review note..."
                  className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                />
                <div className="flex flex-wrap gap-2">
                  {(['verified', 'pending', 'discrepancy', 'critical'] as VerificationStatus[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          updateDocumentStatus(doc.id, st, statusNote.trim() || undefined);
                          setStatusNote('');
                        }}
                        className={`rounded-[6px] border px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                          doc.status === st
                            ? 'border-[var(--accent-verified)] bg-[var(--accent-verified-bg)] text-[var(--text-primary)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Version History Timeline */}
          <section className="surface-card rounded-[8px] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-[var(--accent-evidence)]" />
                <span>Immutable Version Chain ({versionChain.length})</span>
                <TermTooltip termId="supersede" />
              </h3>
              <span className="text-[11px] text-[var(--text-muted)]">
                Originals never replaced
              </span>
            </div>

            <div className="space-y-2">
              {versionChain.map((verDoc) => {
                const isCurrent = verDoc.id === doc.id;
                return (
                  <Link
                    key={verDoc.id}
                    href={`/evidence-vault/${verDoc.id}`}
                    className={`block rounded-[6px] border p-3 transition-colors ${
                      isCurrent
                        ? 'border-[var(--accent-evidence-border)] bg-[var(--accent-evidence-bg)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-raised)] hover:bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                        Version {verDoc.version} · {verDoc.documentCode}
                      </span>
                      <StatusBadge status={verDoc.status} />
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1">
                      Uploaded {formatUtcShortDateTime(verDoc.uploadedAt)} by {redactCollectorName(verDoc.collectorName, activeRole)}
                    </p>
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Grid: Linked Extracted Figures & Document Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-6 surface-card rounded-[8px] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Linked Extracted Figures ({linkedClaims.length})
            </h3>
            {doc.pollingUnitId && (
              <Link
                href="/overview"
                onClick={() => setInspectedUnitId(doc.pollingUnitId!)}
                className="text-xs font-medium text-[var(--accent-evidence)] hover:underline"
              >
                Open Polling Unit Trace →
              </Link>
            )}
          </div>

          {linkedClaims.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No extracted figure claims have been linked to this document yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-[var(--text-muted)]">
                    <th className="py-2 pr-2 font-medium">Claim</th>
                    <th className="py-2 px-2 font-medium">Target</th>
                    <th className="py-2 pl-2 font-medium text-right">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {linkedClaims.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2 pr-2 font-mono-tabular text-[var(--text-muted)]">
                        {c.id}
                        {c.supersedesClaimId && (
                          <span className="block text-[10px] text-[var(--accent-evidence)]">
                            supersedes {c.supersedesClaimId}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2 text-[var(--text-primary)]">
                        {c.candidateId
                          ? getCandidateLabel(c.candidateId)
                          : c.field?.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono-tabular font-semibold text-[var(--text-primary)]">
                        {formatNumberEn(c.value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-6 surface-card rounded-[8px] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Document Audit Trail ({docAuditTrail.length})
            </h3>
            <ChainIntegrityIndicator logs={snapshot.auditLogs} />
          </div>

          {docAuditTrail.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">
              No audit log entries recorded for this document yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {docAuditTrail.map((entry) => (
                <div
                  key={entry.id}
                  className="surface-raised rounded-[6px] p-3 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                      #{entry.sequence} · {entry.action}
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {formatUtcShortDateTime(entry.timestamp)}
                    </span>
                  </div>
                  <p className="text-[var(--text-muted)]">{redactTextPII(entry.detail, activeRole)}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
                    <span>
                      {redactCollectorName(entry.actorName, activeRole)} ({entry.actorRole})
                    </span>
                    <HashChip hash={entry.entryHash} label="Entry" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <UploadEvidenceDrawer
        open={versionDrawerOpen}
        onClose={() => setVersionDrawerOpen(false)}
        presetSlot={{
          electionId: doc.electionId,
          locationLabel: doc.locationLabel,
          category: doc.category,
          stage: doc.stage,
          pollingUnitId: doc.pollingUnitId,
          wardId: doc.wardId,
          lgaId: doc.lgaId,
        }}
      />
    </div>
  );
}
