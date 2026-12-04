'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  FileText,
  Fingerprint,
  GitBranch,
  Image as ImageIcon,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useETrace } from './Providers';
import {
  AccessLevelBadge,
  FingerprintDisclaimerBanner,
  HashChip,
  SourceClassificationBadge,
} from './ui';
import { computeFileSha256 } from '@/lib/data/crypto';
import { etraceRepo } from '@/lib/data/repository';
import {
  AccessLevel,
  DocumentCategory,
  ElectionStage,
  ResultDocument,
  SourceClassification,
} from '@/lib/data/types';

interface StagedFileItem {
  localId: string;
  file: File;
  sha256Hash: string | null;
  computing: boolean;
  duplicateOf?: ResultDocument;
  allowDuplicateQuarantine: boolean;
}

interface LocationOption {
  key: string;
  label: string;
  stage: ElectionStage;
  pollingUnitId?: string;
  wardId?: string;
  lgaId?: string;
}

const CATEGORIES: DocumentCategory[] = [
  'Polling unit result sheet',
  'Ward collation',
  'LGA collation',
  'State collation',
  'Official declaration',
  'Observer report',
  'Party agent copy',
  'Other',
];

const SOURCE_CLASSIFICATIONS: Array<{
  value: SourceClassification;
  hint: string;
}> = [
  {
    value: 'Official record',
    hint: 'Issued or published by an electoral authority at polling or collation stage.',
  },
  {
    value: 'Observer submission',
    hint: 'Captured independently by accredited civic observers or party agents.',
  },
  {
    value: 'Supporting evidence',
    hint: 'Supplementary affidavits, incident logs, or verification dossiers.',
  },
];

const ACCESS_LEVELS: AccessLevel[] = ['Public', 'Restricted', 'Confidential'];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function inferStageFromCategory(cat: DocumentCategory): ElectionStage {
  if (cat === 'Ward collation') return 'ward';
  if (cat === 'LGA collation') return 'lga';
  if (cat === 'State collation') return 'state';
  if (cat === 'Official declaration') return 'declaration';
  return 'polling_unit';
}

export function UploadEvidenceDrawer({
  open,
  onClose,
  presetSlot,
}: {
  open: boolean;
  onClose: () => void;
  presetSlot?: {
    electionId: string;
    locationLabel: string;
    category: DocumentCategory;
    stage: ElectionStage;
    pollingUnitId?: string;
    wardId?: string;
    lgaId?: string;
  };
}) {
  const { snapshot, activeElectionId, activeRole, captureEvidence } = useETrace();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [stagedFiles, setStagedFiles] = useState<StagedFileItem[]>([]);
  const [dragActive, setDragActive] = useState(false);

  // Metadata state
  const [electionId, setElectionId] = useState(presetSlot?.electionId || activeElectionId);
  const [locationSearch, setLocationSearch] = useState('');
  const [selectedLocationKey, setSelectedLocationKey] = useState(
    presetSlot?.pollingUnitId
      ? `pu:${presetSlot.pollingUnitId}`
      : presetSlot?.wardId
      ? `ward:${presetSlot.wardId}`
      : presetSlot?.lgaId
      ? `lga:${presetSlot.lgaId}`
      : 'pu:pu-001'
  );
  const [category, setCategory] = useState<DocumentCategory>(
    presetSlot?.category || 'Polling unit result sheet'
  );
  const [sourceOrganization, setSourceOrganization] = useState('Civic Field Network, Nasarawa');
  const [collectorName, setCollectorName] = useState('Ibrahim Musa');
  const [originalCreatedAt, setOriginalCreatedAt] = useState('');
  const [sourceClassification, setSourceClassification] =
    useState<SourceClassification>('Observer submission');
  const [accessLevel, setAccessLevel] = useState<AccessLevel>('Public');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [registeredDocs, setRegisteredDocs] = useState<ResultDocument[]>([]);
  const [queuedCount, setQueuedCount] = useState(0);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const finished = registeredDocs.length > 0 || queuedCount > 0;

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const locationOptions = useMemo<LocationOption[]>(() => {
    const opts: LocationOption[] = [];
    snapshot.pollingUnits.forEach((pu) => {
      opts.push({
        key: `pu:${pu.id}`,
        label: `${pu.code} · ${pu.name}`,
        stage: 'polling_unit',
        pollingUnitId: pu.id,
        wardId: pu.wardId,
        lgaId: pu.lgaId,
      });
    });
    snapshot.wards.forEach((w) => {
      opts.push({
        key: `ward:${w.id}`,
        label: `${w.code.replace(/-/g, '/')} · ${w.name} Ward`,
        stage: 'ward',
        wardId: w.id,
        lgaId: w.lgaId,
      });
    });
    snapshot.lgas.forEach((l) => {
      opts.push({
        key: `lga:${l.id}`,
        label: `${l.code.replace(/-/g, '/')} · ${l.name} LGA`,
        stage: 'lga',
        lgaId: l.id,
      });
    });
    snapshot.states.forEach((s) => {
      opts.push({
        key: `state:${s.id}`,
        label: `${s.code} · ${s.name}`,
        stage: 'state',
      });
    });
    return opts;
  }, [snapshot]);

  const filteredLocations = useMemo(() => {
    const q = locationSearch.trim().toLowerCase();
    if (!q) return locationOptions.slice(0, 24);
    return locationOptions.filter((opt) => opt.label.toLowerCase().includes(q)).slice(0, 24);
  }, [locationOptions, locationSearch]);

  const selectedLocation = useMemo(
    () =>
      locationOptions.find((o) => o.key === selectedLocationKey) ??
      locationOptions[0],
    [locationOptions, selectedLocationKey]
  );

  // Check if slot already has versioned documents (never replace, always append N+1)
  const existingSlotDocs = useMemo(() => {
    if (!selectedLocation) return [];
    const locKey =
      selectedLocation.pollingUnitId ||
      selectedLocation.wardId ||
      selectedLocation.lgaId ||
      selectedLocation.label;
    const slotKey = `${electionId}:${locKey}:${category}`;
    return snapshot.documents
      .filter((d) => d.slotKey === slotKey && d.status !== 'duplicate')
      .sort((a, b) => a.version - b.version);
  }, [snapshot.documents, electionId, selectedLocation, category]);

  if (!open) return null;

  const ingestFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList).filter(
      (f) => f.type.startsWith('image/') || f.type === 'application/pdf'
    );
    if (incoming.length === 0) return;

    const initialEntries: StagedFileItem[] = incoming.map((file, i) => ({
      localId: `${Date.now()}-${i}-${file.name}`,
      file,
      sha256Hash: null,
      computing: true,
      allowDuplicateQuarantine: false,
    }));

    setStagedFiles((prev) => [...prev, ...initialEntries]);

    // Compute Web Crypto SHA-256 fingerprint immediately before anything else
    for (const item of initialEntries) {
      const hash = await computeFileSha256(item.file);
      const duplicateMatch = etraceRepo.findDocumentByHash(hash);
      setStagedFiles((prev) =>
        prev.map((entry) =>
          entry.localId === item.localId
            ? {
                ...entry,
                sha256Hash: hash,
                computing: false,
                duplicateOf: duplicateMatch,
              }
            : entry
        )
      );
    }
  };

  const removeStagedFile = (localId: string) => {
    setStagedFiles((prev) => prev.filter((f) => f.localId !== localId));
  };

  const toggleDuplicateQuarantine = (localId: string) => {
    setStagedFiles((prev) =>
      prev.map((f) =>
        f.localId === localId
          ? { ...f, allowDuplicateQuarantine: !f.allowDuplicateQuarantine }
          : f
      )
    );
  };

  const allHashed = stagedFiles.length > 0 && stagedFiles.every((f) => !f.computing && f.sha256Hash);
  const blockedDuplicates = stagedFiles.filter(
    (f) => f.duplicateOf && !f.allowDuplicateQuarantine
  );
  const readyToRegister =
    allHashed &&
    blockedDuplicates.length === 0 &&
    sourceOrganization.trim().length > 0 &&
    collectorName.trim().length > 0;

  const handleRegisterAll = async () => {
    if (!readyToRegister || !selectedLocation) return;
    setSubmitting(true);
    const created: ResultDocument[] = [];
    let queued = 0;
    setCaptureError(null);
    const stage = inferStageFromCategory(category);

    for (const item of stagedFiles) {
      if (!item.sha256Hash) continue;
      let doc: ResultDocument | null = null;
      try {
      doc = await captureEvidence({
        electionId,
        stage,
        pollingUnitId: selectedLocation.pollingUnitId,
        wardId: selectedLocation.wardId,
        lgaId: selectedLocation.lgaId,
        locationLabel: selectedLocation.label,
        category,
        sourceClassification,
        accessLevel,
        sourceOrganization: sourceOrganization.trim(),
        collectorName: collectorName.trim(),
        originalCreatedAt: originalCreatedAt || undefined,
        fileName: item.file.name,
        mimeType: item.file.type || 'application/octet-stream',
        fileSizeBytes: item.file.size,
        sha256Hash: item.sha256Hash,
        notes: notes.trim() || undefined,
        duplicateOfDocumentId: item.duplicateOf?.id,
        blob: item.file,
      });
      } catch (err) {
        setCaptureError(err instanceof Error ? err.message : 'Upload failed');
        setSubmitting(false);
        return;
      }
      if (doc) created.push(doc);
      else queued += 1;
    }

    setQueuedCount(queued);
    setRegisteredDocs(created);
    setSubmitting(false);
  };

  const handleResetAndClose = () => {
    setStep(1);
    setStagedFiles([]);
    setRegisteredDocs([]);
    setQueuedCount(0);
    setCaptureError(null);
    setNotes('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-drawer-title"
      className="fixed inset-0 z-50 flex justify-end bg-black/65"
      onClick={handleResetAndClose}
    >
      <aside
        className="w-full max-w-2xl h-full overflow-y-auto bg-[var(--bg-surface)] border-l border-[var(--border-hairline)] p-5 sm:p-6 flex flex-col justify-between gap-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="space-y-5">
          {/* Drawer Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
            <div>
              <p className="text-xs text-[var(--text-muted)]">
                Evidence Registration Pipeline · Active Role: {activeRole}
              </p>
              <h2
                id="upload-drawer-title"
                className="font-serif-display text-2xl sm:text-3xl text-[var(--text-primary)] mt-0.5"
              >
                {finished
                  ? registeredDocs.length > 0 ? 'Evidence Registered in Vault' : 'Saved on this device'
                  : presetSlot
                  ? `Append New Version (v${existingSlotDocs.length + 1})`
                  : 'Register Evidence Artifact'}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleResetAndClose}
              aria-label="Close evidence upload drawer"
              className="rounded-[6px] border border-[var(--border-hairline)] p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <FingerprintDisclaimerBanner />

          {captureError && (
            <p role="alert" className="rounded-[8px] border border-[var(--accent-critical-border)] bg-[var(--accent-critical-bg)] p-3 text-sm text-[var(--accent-critical)]">
              {captureError}
            </p>
          )}

          {/* Stepper Indicator */}
          {!finished && (
            <nav aria-label="Upload Steps" className="grid grid-cols-4 gap-2">
              {[
                { num: 1, label: '1. Select Files' },
                { num: 2, label: '2. SHA-256 Check' },
                { num: 3, label: '3. Metadata' },
                { num: 4, label: '4. Review' },
              ].map((s) => (
                <button
                  key={s.num}
                  type="button"
                  disabled={s.num > 1 && stagedFiles.length === 0}
                  onClick={() => setStep(s.num as 1 | 2 | 3 | 4)}
                  className={`rounded-[6px] border px-2.5 py-2 text-left text-xs font-medium transition-colors truncate ${
                    step === s.num
                      ? 'border-[var(--accent-verified-border)] bg-[var(--accent-verified-bg)] text-[var(--text-primary)]'
                      : step > s.num
                      ? 'border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--accent-verified)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </nav>
          )}

          {/* Completion Screen */}
          {finished ? (
            <div className="space-y-4">
              {queuedCount > 0 && (
                <div role="status" className="rounded-[8px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] p-4 text-sm text-[var(--accent-discrepancy)]">
                  {queuedCount} file{queuedCount > 1 ? 's are' : ' is'} saved on this device and will upload automatically as soon as you have a connection. Nothing is lost if you close the app.
                </div>
              )}
              {registeredDocs.length > 0 && (
              <>
              <div className="rounded-[8px] border border-[var(--accent-verified-border)] bg-[var(--accent-verified-bg)] p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-[var(--accent-verified)] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    {registeredDocs.length} artifact{registeredDocs.length > 1 ? 's' : ''} stored in IndexedDB and recorded in the hash-chained audit log.
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Each document has been assigned a permanent Document ID and immutable custody record.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {registeredDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="surface-raised rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
                          {doc.documentCode}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">
                          Version {doc.version}
                        </span>
                        <SourceClassificationBadge classification={doc.sourceClassification} />
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {doc.fileName} · {doc.locationLabel}
                      </p>
                      <HashChip hash={doc.sha256Hash} label="SHA-256" />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/evidence-vault/${doc.id}/review?autostart=1`}
                        onClick={handleResetAndClose}
                        className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-evidence-border)] bg-[var(--accent-evidence-bg)] px-3 py-2 text-xs font-semibold text-[var(--accent-evidence)]"
                      >
                        <span>Extract figures</span>
                      </Link>
                      <Link
                        href={`/evidence-vault/${doc.id}`}
                        onClick={handleResetAndClose}
                        className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] px-3.5 py-2 text-xs font-semibold text-[#0A0E13]"
                      >
                        <span>Open Document</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
              </>
              )}
            </div>
          ) : (
            <>
              {/* STEP 1: DRAG & DROP OR CAMERA CAPTURE */}
              {step === 1 && (
                <div className="space-y-4">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragActive(true);
                    }}
                    onDragLeave={() => setDragActive(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragActive(false);
                      void ingestFiles(e.dataTransfer.files);
                    }}
                    className={`rounded-[10px] border-2 border-dashed p-8 text-center transition-colors space-y-4 ${
                      dragActive
                        ? 'border-[var(--accent-verified)] bg-[var(--accent-verified-bg)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-canvas)]'
                    }`}
                  >
                    <div className="mx-auto w-11 h-11 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--accent-evidence)]">
                      <Upload className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        Drop result sheet images or PDFs here
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Supports multiple JPEG, PNG, WebP, SVG, or PDF files. SHA-256 fingerprints are computed locally in your browser before registration.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 rounded-[6px] bg-[var(--accent-verified)] px-4 py-2 text-xs font-semibold text-[#0A0E13] hover:opacity-90"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Select Files</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="inline-flex items-center gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                      >
                        <Camera className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
                        <span>Camera Capture (Mobile)</span>
                      </button>
                    </div>

                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/*,application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        void ingestFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) => {
                        void ingestFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </div>

                  {stagedFiles.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-[var(--text-muted)]">
                        Selected Artifacts ({stagedFiles.length})
                      </p>
                      {stagedFiles.map((item) => (
                        <div
                          key={item.localId}
                          className="surface-raised rounded-[8px] p-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            {item.file.type === 'application/pdf' ? (
                              <FileText className="w-4 h-4 text-[var(--accent-discrepancy)] shrink-0" />
                            ) : (
                              <ImageIcon className="w-4 h-4 text-[var(--accent-evidence)] shrink-0" />
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                                {item.file.name}
                              </p>
                              <p className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                                {item.file.type || 'unknown'} · {formatBytes(item.file.size)}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {item.sha256Hash && <HashChip hash={item.sha256Hash} />}
                            <button
                              type="button"
                              onClick={() => removeStagedFile(item.localId)}
                              aria-label={`Remove ${item.file.name}`}
                              className="p-1 text-[var(--text-muted)] hover:text-[var(--accent-critical)]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* STEP 2: LIVE SHA-256 FINGERPRINTS & DUPLICATE DETECTION */}
              {step === 2 && (
                <div className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                      <Fingerprint className="w-4 h-4 text-[var(--accent-verified)]" />
                      <span>Web Crypto SHA-256 Fingerprints & Duplicate Check</span>
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Every artifact is hashed client-side and compared against all registered documents before entering metadata.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {stagedFiles.map((item) => (
                      <div
                        key={item.localId}
                        className="surface-raised rounded-[8px] p-4 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {item.file.name}
                            </p>
                            <p className="text-[11px] font-mono-tabular text-[var(--text-muted)]">
                              Type: {item.file.type || 'application/octet-stream'} · Size: {formatBytes(item.file.size)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeStagedFile(item.localId)}
                            aria-label={`Remove ${item.file.name}`}
                            className="p-1 text-[var(--text-muted)] hover:text-[var(--accent-critical)]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {item.computing ? (
                            <span className="text-xs font-mono-tabular text-[var(--accent-evidence)]">
                              Computing SHA-256 via Web Crypto API...
                            </span>
                          ) : item.sha256Hash ? (
                            <HashChip hash={item.sha256Hash} label="SHA-256" />
                          ) : null}
                        </div>

                        {item.duplicateOf && (
                          <div className="rounded-[6px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] p-3 space-y-2">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="w-4 h-4 text-[var(--accent-discrepancy)] shrink-0 mt-0.5" />
                              <div className="text-xs space-y-1">
                                <p className="font-semibold text-[var(--text-primary)]">
                                  Duplicate hash detected: already registered as {item.duplicateOf.documentCode}
                                </p>
                                <p className="text-[var(--text-muted)]">
                                  Location: {item.duplicateOf.locationLabel} (Version {item.duplicateOf.version}). Remove this file and inspect the existing record instead of silently adding a duplicate.
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                              <Link
                                href={`/evidence-vault/${item.duplicateOf.id}`}
                                onClick={handleResetAndClose}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-evidence)] hover:underline"
                              >
                                <span>Open Existing Record ({item.duplicateOf.documentCode})</span>
                                <ArrowRight className="w-3 h-3" />
                              </Link>

                              <label className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-primary)] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={item.allowDuplicateQuarantine}
                                  onChange={() => toggleDuplicateQuarantine(item.localId)}
                                  className="rounded border-[var(--border-hairline)]"
                                />
                                <span>Log as quarantined duplicate event instead</span>
                              </label>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* STEP 3: METADATA & SOURCE CLASSIFICATION */}
              {step === 3 && (
                <div className="space-y-4">
                  {/* Immutability & Version Chain Banner */}
                  <div className="surface-raised rounded-[8px] p-3.5 flex items-start gap-2.5">
                    <GitBranch className="w-4 h-4 text-[var(--accent-verified)] shrink-0 mt-0.5" />
                    <div className="text-xs space-y-0.5">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {existingSlotDocs.length > 0
                          ? `Existing slot chain detected (${existingSlotDocs.length} prior version${existingSlotDocs.length > 1 ? 's' : ''}): uploading will create Version ${existingSlotDocs.length + 1}`
                          : 'New slot record: uploading will register Version 1'}
                      </p>
                      <p className="text-[var(--text-muted)]">
                        Original files are never replaced. New uploads for an occupied slot append Version N+1 in a visible version chain.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[var(--text-primary)]">Election</span>
                      <select
                        value={electionId}
                        onChange={(e) => setElectionId(e.target.value)}
                        className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                      >
                        {snapshot.elections.map((el) => (
                          <option key={el.id} value={el.id}>
                            {el.title} (Demo)
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        Document Category
                      </span>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                        className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Searchable Location Selector */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[var(--text-primary)]">
                      Polling Unit or Collation Location
                    </label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-2.5 pointer-events-none" />
                      <input
                        type="text"
                        value={locationSearch}
                        onChange={(e) => setLocationSearch(e.target.value)}
                        placeholder="Filter polling unit code, ward, LGA, or name..."
                        className="w-full rounded-t-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-3 py-2 text-xs text-[var(--text-primary)]"
                      />
                    </div>
                    <select
                      size={4}
                      value={selectedLocationKey}
                      onChange={(e) => setSelectedLocationKey(e.target.value)}
                      className="w-full rounded-b-[6px] border border-t-0 border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1 text-xs text-[var(--text-primary)]"
                    >
                      {filteredLocations.map((opt) => (
                        <option key={opt.key} value={opt.key} className="py-1">
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Selected: <span className="text-[var(--text-primary)] font-medium">{selectedLocation?.label}</span>
                    </p>
                  </div>

                  {/* Source Classification with Distinct Badges */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-medium text-[var(--text-primary)]">
                      Source Classification
                    </span>
                    <div className="grid grid-cols-1 gap-2">
                      {SOURCE_CLASSIFICATIONS.map((sc) => {
                        const active = sourceClassification === sc.value;
                        return (
                          <button
                            key={sc.value}
                            type="button"
                            onClick={() => setSourceClassification(sc.value)}
                            className={`text-left rounded-[8px] border p-3 transition-colors flex flex-wrap items-center justify-between gap-2 ${
                              active
                                ? 'bg-[var(--bg-raised)] border-[var(--text-muted)]'
                                : 'bg-[var(--bg-canvas)] border-[var(--border-hairline)] hover:bg-[var(--bg-raised)]/50'
                            }`}
                          >
                            <SourceClassificationBadge classification={sc.value} />
                            <span className="text-[11px] text-[var(--text-muted)] flex-1 min-w-[200px]">
                              {sc.hint}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        Source Organisation or Individual
                      </span>
                      <input
                        type="text"
                        required
                        value={sourceOrganization}
                        onChange={(e) => setSourceOrganization(e.target.value)}
                        className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        Collector Name
                      </span>
                      <input
                        type="text"
                        required
                        value={collectorName}
                        onChange={(e) => setCollectorName(e.target.value)}
                        className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        Original Creation Date (if reliably available)
                      </span>
                      <input
                        type="datetime-local"
                        value={originalCreatedAt}
                        onChange={(e) => setOriginalCreatedAt(e.target.value)}
                        className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-xs font-medium text-[var(--text-primary)]">
                        Access Level
                      </span>
                      <select
                        value={accessLevel}
                        onChange={(e) => setAccessLevel(e.target.value as AccessLevel)}
                        className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                      >
                        {ACCESS_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[var(--text-primary)]">
                      Chain of Custody Notes (Optional)
                    </span>
                    <textarea
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Note lighting conditions, physical sheet serial number, or observer remarks..."
                      className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                    />
                  </label>
                </div>
              )}

              {/* STEP 4: REVIEW & REGISTER */}
              {step === 4 && (
                <div className="space-y-4">
                  <div className="surface-raised rounded-[8px] p-4 space-y-3">
                    <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                      Registration Summary
                    </h3>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <dt className="text-[var(--text-muted)]">Location</dt>
                        <dd className="font-medium text-[var(--text-primary)] mt-0.5">
                          {selectedLocation?.label}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Document Category</dt>
                        <dd className="font-medium text-[var(--text-primary)] mt-0.5">
                          {category}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Source Classification</dt>
                        <dd className="mt-1">
                          <SourceClassificationBadge classification={sourceClassification} />
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Access & Version</dt>
                        <dd className="flex items-center gap-2 mt-1">
                          <AccessLevelBadge level={accessLevel} />
                          <span className="font-mono-tabular text-[var(--text-primary)]">
                            Version {existingSlotDocs.length + 1}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Source Organisation / Collector</dt>
                        <dd className="text-[var(--text-primary)] mt-0.5">
                          {sourceOrganization} · {collectorName}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--text-muted)]">Original Creation Date</dt>
                        <dd className="text-[var(--text-primary)] mt-0.5">
                          {originalCreatedAt ? originalCreatedAt : 'Not specified'}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[var(--text-muted)]">
                      Artifacts Ready for Registration ({stagedFiles.length})
                    </p>
                    {stagedFiles.map((item) => (
                      <div
                        key={item.localId}
                        className="surface-card rounded-[8px] p-3 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="text-xs">
                          <p className="font-medium text-[var(--text-primary)]">{item.file.name}</p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            {formatBytes(item.file.size)} · {item.duplicateOf ? 'Quarantined duplicate' : 'New immutable record'}
                          </p>
                        </div>
                        {item.sha256Hash && <HashChip hash={item.sha256Hash} label="SHA-256" />}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer Controls */}
        <div className="border-t border-[var(--border-hairline)] pt-4 flex items-center justify-between gap-3">
          {finished ? (
            <button
              type="button"
              onClick={handleResetAndClose}
              className="ml-auto rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)]"
            >
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => (step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3 | 4) : handleResetAndClose())}
                className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)]"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{step > 1 ? 'Back' : 'Cancel'}</span>
              </button>

              {step < 4 ? (
                <button
                  type="button"
                  disabled={
                    (step === 1 && stagedFiles.length === 0) ||
                    (step === 2 && (!allHashed || blockedDuplicates.length > 0))
                  }
                  onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3 | 4)}
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] px-4 py-2 text-xs font-semibold text-[#0A0E13] disabled:opacity-40"
                >
                  <span>Continue</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!readyToRegister || submitting}
                  onClick={() => void handleRegisterAll()}
                  className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] px-4 py-2 text-xs font-semibold text-[#0A0E13] disabled:opacity-40"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{submitting ? 'Registering...' : 'Register Evidence'}</span>
                </button>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
