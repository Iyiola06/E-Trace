'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Download,
  FileText,
  Filter,
  LayoutGrid,
  LayoutList,
  Lock,
  Plus,
  Search,
} from 'lucide-react';
import { useETrace } from './Providers';
import {
  AccessLevelBadge,
  ChainIntegrityIndicator,
  DemoDataLabel,
  FingerprintDisclaimerBanner,
  HashChip,
  SourceClassificationBadge,
  StatusBadge,
} from './ui';
import { UploadEvidenceDrawer } from './UploadEvidenceDrawer';
import { TermTooltip } from './TermTooltip';
import { canRoleAccessDocument } from '@/lib/data/repository';
import { canPerformAction, redactCollectorName } from '@/lib/auth/permissions';
import { getVaultBlob } from '@/lib/data/blobStore';
import { verifyAuditLogChain } from '@/lib/data/crypto';
import {
  DocumentCategory,
  ResultDocument,
  SourceClassification,
  VerificationStatus,
} from '@/lib/data/types';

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

const SOURCE_CLASSES: SourceClassification[] = [
  'Official record',
  'Observer submission',
  'Supporting evidence',
];

const STATUSES: VerificationStatus[] = [
  'verified',
  'pending',
  'discrepancy',
  'critical',
  'duplicate',
];

function GalleryThumbnail({ doc }: { doc: ResultDocument }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    if (doc.mimeType.startsWith('image/')) {
      getVaultBlob(doc.id).then((blob) => {
        if (!active || !blob) return;
        createdUrl = URL.createObjectURL(blob);
        setPreviewUrl(createdUrl);
      });
    }
    return () => {
      active = false;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [doc.id, doc.mimeType]);

  if (doc.mimeType === 'application/pdf') {
    return (
      <div className="h-40 w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] flex flex-col items-center justify-center gap-2 text-[var(--text-muted)]">
        <FileText className="w-8 h-8 text-[var(--accent-discrepancy)]" aria-hidden="true" />
        <span className="font-mono-tabular text-[11px]">PDF Document</span>
      </div>
    );
  }

  if (!previewUrl) {
    return (
      <div className="h-40 w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] flex items-center justify-center text-xs text-[var(--text-muted)]">
        Loading preview...
      </div>
    );
  }

  return (
    <div className="h-40 w-full rounded-[6px] border border-[var(--border-hairline)] bg-[#F5F2EA] overflow-hidden flex items-center justify-center">
      <img
        src={previewUrl}
        alt={`${doc.documentCode} preview`}
        className="w-full h-full object-contain"
      />
    </div>
  );
}

export function EvidenceVaultView() {
  const {
    snapshot,
    activeRole,
    isHydrated,
    logEvidencePackageExport,
  } = useETrace();

  const [uploadOpen, setUploadOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'gallery'>('table');

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [electionFilter, setElectionFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | DocumentCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | SourceClassification>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const accessibleDocs = useMemo(
    () =>
      snapshot.documents.filter((d) =>
        canRoleAccessDocument(activeRole, d.accessLevel)
      ),
    [snapshot.documents, activeRole]
  );

  const hiddenCount = snapshot.documents.length - accessibleDocs.length;

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const locQ = locationFilter.trim().toLowerCase();

    return accessibleDocs.filter((doc) => {
      if (electionFilter !== 'all' && doc.electionId !== electionFilter) return false;
      if (categoryFilter !== 'all' && doc.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && doc.status !== statusFilter) return false;
      if (sourceFilter !== 'all' && doc.sourceClassification !== sourceFilter) return false;

      if (locQ && !doc.locationLabel.toLowerCase().includes(locQ)) return false;

      if (q) {
        const hay = `${doc.documentCode} ${doc.locationLabel} ${doc.fileName} ${doc.sha256Hash} ${doc.sourceOrganization} ${doc.collectorName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (dateFrom) {
        const docDay = doc.uploadedAt.slice(0, 10);
        if (docDay < dateFrom) return false;
      }
      if (dateTo) {
        const docDay = doc.uploadedAt.slice(0, 10);
        if (docDay > dateTo) return false;
      }

      return true;
    });
  }, [
    accessibleDocs,
    searchQuery,
    electionFilter,
    locationFilter,
    categoryFilter,
    statusFilter,
    sourceFilter,
    dateFrom,
    dateTo,
  ]);

  const canUpload = canPerformAction(activeRole, 'upload_evidence');
  const canExportPackage = canPerformAction(activeRole, 'export_evidence_manifest');

  const handleExportEvidencePackage = () => {
    if (!canExportPackage) return;
    const chainCheck = verifyAuditLogChain(snapshot.auditLogs);
    const manifest = {
      platform: 'E-TRACE (Electoral Traceability, Reconstruction and Accountability)',
      exportedAt: new Date().toISOString(),
      exportedByRole: activeRole,
      disclaimer:
        'Independent verification platform. Findings are investigative leads, not official declarations. Demo data, not real results.',
      fingerprintNotice:
        'A fingerprint proves a file has not changed since registration. It does not prove the original document is authentic.',
      auditChainIntegrity: chainCheck,
      documentCount: filteredDocs.length,
      documents: filteredDocs.map((d) => ({
        documentCode: d.documentCode,
        id: d.id,
        electionId: d.electionId,
        locationLabel: d.locationLabel,
        category: d.category,
        sourceClassification: d.sourceClassification,
        accessLevel: d.accessLevel,
        version: d.version,
        previousDocumentId: d.previousDocumentId ?? null,
        duplicateOfDocumentId: d.duplicateOfDocumentId ?? null,
        sha256Hash: d.sha256Hash,
        fileName: d.fileName,
        mimeType: d.mimeType,
        fileSizeBytes: d.fileSizeBytes,
        sourceOrganization: d.sourceOrganization,
        collectorName: redactCollectorName(d.collectorName, activeRole),
        originalCreatedAt: d.originalCreatedAt ?? null,
        uploadedAt: d.uploadedAt,
        verificationStatus: d.status,
        lastVerifiedAt: d.lastVerifiedAt ?? null,
        lastVerifyResult: d.lastVerifyResult ?? null,
      })),
    };

    const blob = new Blob([JSON.stringify(manifest, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `etrace-evidence-package-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);

    logEvidencePackageExport(filteredDocs.length);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setElectionFilter('all');
    setLocationFilter('');
    setCategoryFilter('all');
    setStatusFilter('all');
    setSourceFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <div className="space-y-6">
      {/* Top Action & Integrity Bar */}
      <div className="surface-card rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div data-tour="vault-chain-indicator" className="inline-flex items-center gap-1">
            <ChainIntegrityIndicator logs={snapshot.auditLogs} />
            <TermTooltip termId="chain-integrity" />
          </div>
          <DemoDataLabel />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canExportPackage && (
            <button
              type="button"
              onClick={handleExportEvidencePackage}
              className="inline-flex items-center gap-2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
              <span>Export evidence package</span>
            </button>
          )}

          {canUpload ? (
            <button
              type="button"
              data-tour="vault-upload-btn"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-2 rounded-[6px] bg-[var(--accent-verified)] px-4 py-2 text-xs font-semibold text-[#0A0E13] hover:opacity-90 transition-opacity"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Register Evidence</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-2 text-xs text-[var(--text-muted)]">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{activeRole}: Read-Only Evidence Access</span>
            </span>
          )}
        </div>
      </div>

      <FingerprintDisclaimerBanner />

      {hiddenCount > 0 && (
        <div
          role="status"
          className="rounded-[8px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-[var(--text-primary)]"
        >
          <span className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-[var(--accent-discrepancy)] shrink-0" />
            <span>
              {hiddenCount} Restricted or Confidential document{hiddenCount > 1 ? 's are' : ' is'} hidden under the active role ({activeRole}). Switch role in the header to inspect access-controlled records.
            </span>
          </span>
        </div>
      )}

      {/* Filter Toolbar */}
      <section aria-label="Vault Filters" className="surface-card rounded-[8px] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Filter className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
            <span>Filter Evidence Artifacts</span>
            <span className="font-mono-tabular text-[var(--text-muted)] font-normal">
              ({filteredDocs.length} of {accessibleDocs.length} accessible)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline"
            >
              Clear filters
            </button>

            <div
              role="group"
              aria-label="Vault view mode"
              className="inline-flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  viewMode === 'table'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Table</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('gallery')}
                aria-label="Gallery view"
                className={`inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors ${
                  viewMode === 'gallery'
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-hairline)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Gallery</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Doc ID, hash, file, collector..."
              aria-label="Search evidence vault"
              className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)]"
            />
          </div>

          <input
            type="text"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            placeholder="Location (e.g. Sabon Gari, KR/01)..."
            aria-label="Filter by location"
            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          />

          <select
            aria-label="Filter by election"
            value={electionFilter}
            onChange={(e) => setElectionFilter(e.target.value)}
            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All Elections</option>
            {snapshot.elections.map((el) => (
              <option key={el.id} value={el.id}>
                {el.title}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | DocumentCategory)}
            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by source classification"
            value={sourceFilter}
            onChange={(e) =>
              setSourceFilter(e.target.value as 'all' | SourceClassification)
            }
            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All Source Classes</option>
            {SOURCE_CLASSES.map((sc) => (
              <option key={sc} value={sc}>
                {sc}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by verification status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | VerificationStatus)
            }
            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All Statuses</option>
            {STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <input
            type="date"
            aria-label="Uploaded from date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          />

          <input
            type="date"
            aria-label="Uploaded to date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          />
        </div>
      </section>

      {/* Vault Content: Table or Gallery */}
      {filteredDocs.length === 0 ? (
        <div className="surface-card rounded-[8px] p-10 text-center space-y-3">
          <p className="text-sm font-medium text-[var(--text-primary)]">
            No documents match your active filters.
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Adjust filters above or register a new result sheet artifact.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-4 py-2 text-xs font-medium text-[var(--text-primary)]"
          >
            Reset Filters
          </button>
        </div>
      ) : viewMode === 'table' ? (
        <div className="surface-card rounded-[8px] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-muted)]">
                  <th className="py-3 px-4 font-medium">Document ID</th>
                  <th className="py-3 px-3 font-medium">Location & Category</th>
                  <th className="py-3 px-3 font-medium">Source Class</th>
                  <th className="py-3 px-3 font-medium">Access</th>
                  <th className="py-3 px-3 font-medium">Ver.</th>
                  <th className="py-3 px-3 font-medium" data-tour="vault-hash-col">
                    <span className="inline-flex items-center">
                      SHA-256 Fingerprint
                      <TermTooltip termId="sha256" />
                    </span>
                  </th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {filteredDocs.map((doc) => (
                  <tr
                    key={doc.id}
                    className="hover:bg-[var(--bg-raised)]/50 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono-tabular whitespace-nowrap">
                      <Link
                        href={`/evidence-vault/${doc.id}`}
                        className="font-semibold text-[var(--text-primary)] hover:text-[var(--accent-evidence)]"
                      >
                        {doc.documentCode}
                      </Link>
                      <span className="block text-[10px] text-[var(--text-muted)]">
                        {new Date(doc.uploadedAt).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </td>
                    <td className="py-3 px-3 min-w-[210px]">
                      <p className="font-medium text-[var(--text-primary)]">
                        {doc.locationLabel}
                      </p>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {doc.category} · {redactCollectorName(doc.collectorName, activeRole)}
                      </p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <SourceClassificationBadge classification={doc.sourceClassification} />
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <AccessLevelBadge level={doc.accessLevel} />
                    </td>
                    <td className="py-3 px-3 font-mono-tabular whitespace-nowrap text-[var(--text-primary)]">
                      v{doc.version}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <HashChip hash={doc.sha256Hash} />
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <StatusBadge status={doc.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <Link
                        href={`/evidence-vault/${doc.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-evidence)] hover:underline"
                      >
                        <span>Inspect</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDocs.map((doc) => (
            <article
              key={doc.id}
              className="surface-card rounded-[8px] p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-3">
                {isHydrated ? (
                  <GalleryThumbnail doc={doc} />
                ) : (
                  <div className="h-40 w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)]" />
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tabular text-xs font-semibold text-[var(--text-primary)]">
                    {doc.documentCode} · v{doc.version}
                  </span>
                  <StatusBadge status={doc.status} />
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {doc.locationLabel}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {doc.category} · {doc.sourceOrganization}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <SourceClassificationBadge classification={doc.sourceClassification} />
                  <AccessLevelBadge level={doc.accessLevel} />
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                <HashChip hash={doc.sha256Hash} />
                <Link
                  href={`/evidence-vault/${doc.id}`}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-evidence)] hover:underline"
                >
                  <span>Inspect</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      <UploadEvidenceDrawer open={uploadOpen} onClose={() => setUploadOpen(false)} />
    </div>
  );
}
