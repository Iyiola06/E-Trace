'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  FilePlus2,
  FileSearch,
  FileText,
  History,
  Paperclip,
  Plus,
  Save,
  Scale,
  ShieldCheck,
  Square,
  UserCheck,
} from 'lucide-react';
import { useETrace } from './Providers';
import {
  Investigation,
  InvestigationWorkflowStatus,
} from '@/lib/data/types';
import { DemoDataLabel, HashChip, SourceClassificationBadge } from './ui';
import { TermTooltip } from './TermTooltip';
import { canPerformAction } from '@/lib/auth/permissions';
import { canRoleAccessDocument } from '@/lib/data/repository';
import { formatUtcDate, formatUtcShortDateTime } from '@/lib/data/format';

const STATUS_OPTIONS: InvestigationWorkflowStatus[] = [
  'Open',
  'In review',
  'Awaiting evidence',
  'Explained',
  'Unexplained',
  'Closed',
];

const ACCUSATORY_WORDS = /\b(fraud|rigged|rigging|stolen|criminal|guilty|corrupt)\b/i;

function statusChipStyle(status: InvestigationWorkflowStatus) {
  if (status === 'Closed' || status === 'Explained') {
    return {
      color: 'var(--accent-verified)',
      bg: 'var(--accent-verified-bg)',
      border: 'var(--accent-verified-border)',
    };
  }
  if (status === 'Unexplained') {
    return {
      color: 'var(--accent-critical)',
      bg: 'var(--accent-critical-bg)',
      border: 'var(--accent-critical-border)',
    };
  }
  if (status === 'Awaiting evidence' || status === 'In review') {
    return {
      color: 'var(--accent-discrepancy)',
      bg: 'var(--accent-discrepancy-bg)',
      border: 'var(--accent-discrepancy-border)',
    };
  }
  return {
    color: 'var(--accent-evidence)',
    bg: 'var(--accent-evidence-bg)',
    border: 'var(--accent-evidence-border)',
  };
}

export function InvestigationsView() {
  const router = useRouter();
  const {
    snapshot,
    activeRole,
    practiceMode,
    updateInvestigationNote,
    createInvestigationFromDiscrepancy,
    assignInvestigationAnalyst,
    attachInvestigationDocument,
    addInvestigationQuestion,
    toggleInvestigationQuestion,
    recordAuditorSignOff,
    generateVerificationReport,
    markPracticeAction,
  } = useETrace();

  const [selectedId, setSelectedId] = useState<string>(
    snapshot.investigations[0]?.id ?? ''
  );
  const [statusFilter, setStatusFilter] = useState<'all' | InvestigationWorkflowStatus>('all');
  const [showCreatePanel, setShowCreatePanel] = useState(false);

  const selectedInv =
    snapshot.investigations.find((i) => i.id === selectedId) ??
    snapshot.investigations[0];

  const [draftNote, setDraftNote] = useState<string>(selectedInv?.summaryNote ?? '');
  const [draftStatus, setDraftStatus] = useState<InvestigationWorkflowStatus>(
    selectedInv?.status ?? 'Open'
  );
  const [newQuestion, setNewQuestion] = useState('');
  const [selectedDocToAttach, setSelectedDocToAttach] = useState('');
  const [auditorFindings, setAuditorFindings] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Create from discrepancy state
  const [createDiscId, setCreateDiscId] = useState(
    snapshot.discrepancies.find(
      (d) => !snapshot.investigations.some((i) => i.discrepancyId === d.id)
    )?.id ??
      snapshot.discrepancies[0]?.id ??
      ''
  );
  const [createAssigneeName, setCreateAssigneeName] = useState('Tunde Adeyemi');
  const [createNote, setCreateNote] = useState('');

  const canManage = canPerformAction(activeRole, 'manage_investigation');
  const canSignOff = canPerformAction(activeRole, 'auditor_sign_off');
  const canGenerateReport = canPerformAction(activeRole, 'generate_report');

  const analysts = useMemo(
    () =>
      snapshot.users.filter(
        (u) =>
          u.role === 'Verification Analyst' ||
          u.role === 'Independent Auditor' ||
          u.role === 'Super Administrator'
      ),
    [snapshot.users]
  );

  const filteredInvestigations = useMemo(() => {
    if (statusFilter === 'all') return snapshot.investigations;
    return snapshot.investigations.filter((i) => i.status === statusFilter);
  }, [snapshot.investigations, statusFilter]);

  const unlinkedDiscrepancies = useMemo(
    () =>
      snapshot.discrepancies.filter(
        (d) => !snapshot.investigations.some((i) => i.discrepancyId === d.id)
      ),
    [snapshot.discrepancies, snapshot.investigations]
  );

  const accessibleVaultDocs = useMemo(
    () =>
      snapshot.documents.filter((d) => canRoleAccessDocument(activeRole, d.accessLevel)),
    [snapshot.documents, activeRole]
  );

  const handleSelectCase = (inv: Investigation) => {
    setSelectedId(inv.id);
    setDraftNote(inv.summaryNote);
    setDraftStatus(inv.status);
    setAuditorFindings(inv.auditorSignOff?.findings ?? '');
    setSavedNotice(null);
  };

  const hasAccusatoryLanguage = ACCUSATORY_WORDS.test(draftNote);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInv || !draftNote.trim() || !canManage) return;
    updateInvestigationNote(selectedInv.id, draftNote.trim(), draftStatus);
    if (practiceMode && !hasAccusatoryLanguage) {
      markPracticeAction('wroteNeutralNote', 'fair_reporter');
    }
    setSavedNotice(
      practiceMode && !hasAccusatoryLanguage
        ? 'Neutral investigation note recorded in Practice Sandbox. Fair Reporter mission step updated.'
        : 'Investigation status and note appended to case log and Audit Log.'
    );
  };

  const handleCreateCase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createDiscId || !canManage) return;
    const matchedUser = analysts.find((u) => u.name === createAssigneeName);
    const created = createInvestigationFromDiscrepancy({
      discrepancyId: createDiscId,
      assignedAnalystId: matchedUser?.id,
      assignedAnalystName: createAssigneeName,
      initialNote: createNote.trim() || undefined,
    });
    setSelectedId(created.id);
    setDraftNote(created.summaryNote);
    setDraftStatus(created.status);
    setCreateNote('');
    setShowCreatePanel(false);
    setSavedNotice(`Created ${created.caseCode} assigned to ${createAssigneeName}.`);
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInv || !newQuestion.trim() || !canManage) return;
    addInvestigationQuestion(selectedInv.id, newQuestion.trim());
    setNewQuestion('');
  };

  const handleAttachDoc = () => {
    if (!selectedInv || !selectedDocToAttach || !canManage) return;
    attachInvestigationDocument(selectedInv.id, selectedDocToAttach);
    setSelectedDocToAttach('');
  };

  const handleAuditorSignOff = (signStatus: 'approved' | 'flagged_further') => {
    if (!selectedInv || !auditorFindings.trim() || !canSignOff) return;
    recordAuditorSignOff({
      investigationId: selectedInv.id,
      findings: auditorFindings.trim(),
      status: signStatus,
    });
    setSavedNotice(
      signStatus === 'approved'
        ? 'Independent Auditor sign-off recorded and appended to Audit Log.'
        : 'Auditor follow-up request recorded.'
    );
  };

  const handleGenerateCaseReport = () => {
    if (!selectedInv || !canGenerateReport) return;
    const report = generateVerificationReport({
      targetType: 'investigation',
      targetId: selectedInv.id,
    });
    router.push(`/reports/${report.id}`);
  };

  return (
    <div className="space-y-6">
      {/* Neutrality Banner */}
      <div
        role="note"
        aria-label="Investigative Neutrality Notice"
        className="rounded-[8px] border border-[var(--accent-evidence-border)] bg-[var(--accent-evidence-bg)] px-4 py-3 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-start sm:items-center gap-2.5 text-xs text-[var(--text-primary)]">
          <Scale className="w-4 h-4 shrink-0 text-[var(--accent-evidence)] mt-0.5 sm:mt-0" aria-hidden="true" />
          <span className="font-medium">
            An anomaly is an investigative lead, not proof of wrongdoing. Record only evidence-cited findings and missing documentation neutrally.
          </span>
        </div>
        <DemoDataLabel />
      </div>

      {/* Toolbar */}
      <div className="surface-card rounded-[8px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`rounded-[5px] px-2.5 py-1 text-xs font-medium border ${
              statusFilter === 'all'
                ? 'border-[var(--accent-verified)] bg-[var(--bg-raised)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            All ({snapshot.investigations.length})
          </button>
          {STATUS_OPTIONS.map((st) => {
            const count = snapshot.investigations.filter((i) => i.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-[5px] px-2.5 py-1 text-xs font-medium border ${
                  statusFilter === st
                    ? 'border-[var(--accent-verified)] bg-[var(--bg-raised)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <button
              type="button"
              onClick={() => setShowCreatePanel((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-3 py-1.5 text-xs font-semibold hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Create from Discrepancy</span>
            </button>
          )}
          <Link
            href="/discrepancies"
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
          >
            <FileSearch className="w-3.5 h-3.5 text-[var(--accent-discrepancy)]" aria-hidden="true" />
            <span>Discrepancy Leads</span>
          </Link>
        </div>
      </div>

      {/* Create from Discrepancy Form */}
      {showCreatePanel && canManage && (
        <form
          onSubmit={handleCreateCase}
          className="surface-card rounded-[10px] p-5 space-y-4 border-[var(--accent-verified-border)]"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif-display text-xl text-[var(--text-primary)]">
              Open New Investigation from Discrepancy
            </h2>
            <button
              type="button"
              onClick={() => setShowCreatePanel(false)}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="space-y-1.5 text-xs">
              <span className="font-medium text-[var(--text-primary)] block">
                Select Discrepancy Lead
              </span>
              <select
                value={createDiscId}
                onChange={(e) => setCreateDiscId(e.target.value)}
                className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                {(unlinkedDiscrepancies.length > 0
                  ? unlinkedDiscrepancies
                  : snapshot.discrepancies
                ).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.id.toUpperCase()} · {d.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-xs">
              <span className="font-medium text-[var(--text-primary)] block">
                Assign to Analyst
              </span>
              <select
                value={createAssigneeName}
                onChange={(e) => setCreateAssigneeName(e.target.value)}
                className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
              >
                {analysts.map((u) => (
                  <option key={u.id} value={u.name}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="space-y-1.5 text-xs block">
            <span className="font-medium text-[var(--text-primary)] block">
              Initial Neutral Scope Note (optional)
            </span>
            <textarea
              rows={2}
              value={createNote}
              onChange={(e) => setCreateNote(e.target.value)}
              placeholder="State which documents or stages require comparison without presuming cause..."
              className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-4 py-2 text-xs font-semibold hover:opacity-90"
            >
              <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Open Case Dossier</span>
            </button>
          </div>
        </form>
      )}

      {filteredInvestigations.length === 0 ? (
        <div className="surface-card rounded-[10px] p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-[var(--text-primary)]">
            No investigations match the selected status
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            Switch the status filter above or create a new investigation from a flagged discrepancy lead.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Case List */}
          <div className="lg:col-span-4 space-y-2.5">
            {filteredInvestigations.map((inv) => {
              const disc = snapshot.discrepancies.find(
                (d) => d.id === inv.discrepancyId
              );
              const pu = disc
                ? snapshot.pollingUnits.find((p) => p.id === disc.pollingUnitId)
                : undefined;
              const isSelected = selectedInv?.id === inv.id;
              const chip = statusChipStyle(inv.status);

              return (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => handleSelectCase(inv)}
                  className={`w-full text-left rounded-[8px] border p-4 transition-colors space-y-1.5 ${
                    isSelected
                      ? 'border-[var(--accent-verified)] bg-[var(--bg-raised)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:bg-[var(--bg-raised)]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[11px] font-semibold text-[var(--accent-evidence)]">
                      {inv.caseCode}
                    </span>
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                      style={{
                        color: chip.color,
                        backgroundColor: chip.bg,
                        border: `1px solid ${chip.border}`,
                      }}
                    >
                      {inv.status}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {inv.title}
                  </p>
                  {pu && (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {pu.name} ({pu.code})
                    </p>
                  )}
                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-0.5">
                    <span>Assigned: {inv.assignedAnalystName || inv.leadAnalystName}</span>
                    {inv.auditorSignOff && (
                      <span className="text-[var(--accent-verified)] font-medium">
                        Signed off
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Case Workspace */}
          {selectedInv && (
            <div className="lg:col-span-8 space-y-5">
              {(() => {
                const disc = snapshot.discrepancies.find(
                  (d) => d.id === selectedInv.discrepancyId
                );
                const pu = disc
                  ? snapshot.pollingUnits.find((p) => p.id === disc.pollingUnitId)
                  : undefined;
                const attachedDocs = (selectedInv.attachedDocumentIds || [])
                  .map((id) => snapshot.documents.find((d) => d.id === id))
                  .filter((d): d is NonNullable<typeof d> => Boolean(d));
                const unattachedDocs = accessibleVaultDocs.filter(
                  (d) => !(selectedInv.attachedDocumentIds || []).includes(d.id)
                );

                return (
                  <>
                    {/* Case Header & Controls */}
                    <div className="surface-card rounded-[10px] p-5 sm:p-6 space-y-5">
                      <div className="border-b border-[var(--border-hairline)] pb-4 flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-tabular text-xs font-semibold text-[var(--accent-evidence)]">
                              {selectedInv.caseCode}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)]">
                              Opened {formatUtcDate(selectedInv.openedAt)}
                            </span>
                          </div>
                          <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
                            {selectedInv.title}
                          </h2>
                          {pu && (
                            <p className="text-xs text-[var(--text-muted)]">
                              Polling Unit: {pu.name} ({pu.code})
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {pu && (
                            <Link
                              href={`/result-history/${pu.id}`}
                              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
                            >
                              <History className="w-3.5 h-3.5 text-[var(--accent-verified)]" aria-hidden="true" />
                              <span>Result History</span>
                            </Link>
                          )}
                          {canGenerateReport && (
                            <button
                              type="button"
                              onClick={handleGenerateCaseReport}
                              className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--accent-evidence-border)] bg-[var(--accent-evidence-bg)] px-3 py-1.5 text-xs font-medium text-[var(--accent-evidence)] hover:opacity-90"
                            >
                              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Generate Report</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Analyst Assignment + Status & Neutral Note Form */}
                      <form onSubmit={handleSave} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <label
                              htmlFor="inv-status-select"
                              className="flex items-center text-xs font-semibold text-[var(--text-primary)]"
                            >
                              Case Workflow Status
                              <TermTooltip termId="unexplained-difference" />
                            </label>
                            <select
                              id="inv-status-select"
                              value={draftStatus}
                              disabled={!canManage}
                              onChange={(e) =>
                                setDraftStatus(e.target.value as InvestigationWorkflowStatus)
                              }
                              className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] disabled:opacity-60"
                            >
                              {STATUS_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="inv-assignee-select"
                              className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]"
                            >
                              <UserCheck className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
                              <span>Assigned Analyst</span>
                            </label>
                            <select
                              id="inv-assignee-select"
                              value={selectedInv.assignedAnalystName || selectedInv.leadAnalystName}
                              disabled={!canManage}
                              onChange={(e) => {
                                const user = analysts.find((u) => u.name === e.target.value);
                                assignInvestigationAnalyst(
                                  selectedInv.id,
                                  user?.id || 'usr-ana-01',
                                  e.target.value
                                );
                                setSavedNotice(`Assigned ${selectedInv.caseCode} to ${e.target.value}.`);
                              }}
                              className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] disabled:opacity-60"
                            >
                              {analysts.map((u) => (
                                <option key={u.id} value={u.name}>
                                  {u.name} ({u.role})
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label
                            htmlFor="inv-note-textarea"
                            className="flex items-center text-xs font-semibold text-[var(--text-primary)]"
                          >
                            Analyst Notes (Neutral Evidentiary Language)
                            <TermTooltip termId="ndpa-2023" />
                          </label>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Guidance: cite exact Document IDs, SHA-256 prefixes, numerical deltas, and missing documentary records. Never assert intent or wrongdoing.
                          </p>
                          <textarea
                            id="inv-note-textarea"
                            rows={4}
                            disabled={!canManage}
                            value={draftNote}
                            onChange={(e) => setDraftNote(e.target.value)}
                            placeholder="Cite Document IDs, SHA-256 prefixes, exact figure differences, and what records are missing..."
                            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)] leading-relaxed disabled:opacity-60"
                          />
                          {hasAccusatoryLanguage && (
                            <div className="rounded-[6px] border border-[var(--accent-discrepancy)]/50 bg-[var(--accent-discrepancy)]/10 p-2.5 text-[11px] text-[var(--accent-discrepancy)] flex items-start gap-2">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>
                                Neutral-language reminder: replace words like &ldquo;fraud&rdquo;, &ldquo;rigged&rdquo;, or &ldquo;stolen&rdquo; with factual descriptions such as &ldquo;unexplained variance requiring collation sheet review&rdquo;.
                              </span>
                            </div>
                          )}
                        </div>

                        {savedNotice && (
                          <div className="rounded-[6px] border border-[var(--accent-verified)]/50 bg-[var(--accent-verified)]/10 p-3 text-xs text-[var(--accent-verified)] flex items-center gap-2">
                            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            <span>{savedNotice}</span>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-verified)]" aria-hidden="true" />
                            Writes an append-only entry to case history and Audit Log
                          </span>
                          {canManage && (
                            <button
                              type="submit"
                              disabled={!draftNote.trim()}
                              className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-4 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-40"
                            >
                              <Save className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Update Case Note & Status</span>
                            </button>
                          )}
                        </div>
                      </form>
                    </div>

                    {/* Attached Evidence Documents & Unresolved Questions */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {/* Attached Evidence */}
                      <div className="surface-card rounded-[10px] p-5 space-y-3.5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                            <Paperclip className="w-4 h-4 text-[var(--accent-evidence)]" aria-hidden="true" />
                            <span>Attached Evidence ({attachedDocs.length})</span>
                          </h3>
                        </div>

                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {attachedDocs.length === 0 ? (
                            <p className="text-xs text-[var(--text-muted)]">
                              No Vault documents attached to this case yet.
                            </p>
                          ) : (
                            attachedDocs.map((doc) => (
                              <div
                                key={doc.id}
                                className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 space-y-1"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <Link
                                    href={`/evidence-vault/${doc.id}`}
                                    className="font-mono-tabular text-xs font-semibold text-[var(--accent-evidence)] hover:underline"
                                  >
                                    {doc.documentCode}
                                  </Link>
                                  <SourceClassificationBadge classification={doc.sourceClassification} />
                                </div>
                                <p className="text-[11px] text-[var(--text-primary)]">{doc.category}</p>
                                <HashChip hash={doc.sha256Hash} />
                              </div>
                            ))
                          )}
                        </div>

                        {canManage && unattachedDocs.length > 0 && (
                          <div className="flex gap-2 pt-2 border-t border-[var(--border-hairline)]">
                            <select
                              aria-label="Attach Vault document"
                              value={selectedDocToAttach}
                              onChange={(e) => setSelectedDocToAttach(e.target.value)}
                              className="flex-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)] min-w-0"
                            >
                              <option value="">Select Vault document to attach...</option>
                              {unattachedDocs.map((d) => (
                                <option key={d.id} value={d.id}>
                                  {d.documentCode} · {d.category}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={!selectedDocToAttach}
                              onClick={handleAttachDoc}
                              className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40 disabled:opacity-40"
                            >
                              Attach
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Unresolved Questions Checklist */}
                      <div className="surface-card rounded-[10px] p-5 space-y-3.5">
                        <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                          Unresolved Questions ({(selectedInv.unresolvedQuestions || []).filter((q) => !q.resolved).length} open)
                        </h3>

                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {(selectedInv.unresolvedQuestions || []).length === 0 ? (
                            <p className="text-xs text-[var(--text-muted)]">
                              No open documentary questions logged.
                            </p>
                          ) : (
                            (selectedInv.unresolvedQuestions || []).map((q) => (
                              <button
                                key={q.id}
                                type="button"
                                disabled={!canManage}
                                onClick={() => toggleInvestigationQuestion(selectedInv.id, q.id)}
                                className="w-full text-left rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-2.5 flex items-start gap-2.5 hover:bg-[var(--bg-raised)]/50 transition-colors"
                              >
                                {q.resolved ? (
                                  <CheckSquare className="w-4 h-4 text-[var(--accent-verified)] shrink-0 mt-0.5" aria-hidden="true" />
                                ) : (
                                  <Square className="w-4 h-4 text-[var(--accent-discrepancy)] shrink-0 mt-0.5" aria-hidden="true" />
                                )}
                                <div className="space-y-0.5 min-w-0">
                                  <p
                                    className={`text-xs leading-relaxed ${
                                      q.resolved
                                        ? 'line-through text-[var(--text-muted)]'
                                        : 'text-[var(--text-primary)]'
                                    }`}
                                  >
                                    {q.question}
                                  </p>
                                  <p className="text-[10px] text-[var(--text-muted)]">
                                    Added by {q.addedBy}
                                  </p>
                                </div>
                              </button>
                            ))
                          )}
                        </div>

                        {canManage && (
                          <form
                            onSubmit={handleAddQuestion}
                            className="flex gap-2 pt-2 border-t border-[var(--border-hairline)]"
                          >
                            <input
                              type="text"
                              value={newQuestion}
                              onChange={(e) => setNewQuestion(e.target.value)}
                              placeholder="Add documentary question to resolve..."
                              className="flex-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
                            />
                            <button
                              type="submit"
                              disabled={!newQuestion.trim()}
                              className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] disabled:opacity-40"
                            >
                              Add
                            </button>
                          </form>
                        )}
                      </div>
                    </div>

                    {/* Independent Auditor Findings & Sign-Off */}
                    <div className="surface-card rounded-[10px] p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-semibold text-[var(--text-primary)] flex items-center gap-2">
                            <ShieldCheck className="w-4 h-4 text-[var(--accent-verified)]" aria-hidden="true" />
                            <span>Independent Auditor Review & Sign-Off</span>
                          </h3>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            Formal independent verification attestation on evidence sufficiency and neutrality.
                          </p>
                        </div>
                        {selectedInv.auditorSignOff && (
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                            style={{
                              color:
                                selectedInv.auditorSignOff.status === 'approved'
                                  ? 'var(--accent-verified)'
                                  : 'var(--accent-discrepancy)',
                              backgroundColor:
                                selectedInv.auditorSignOff.status === 'approved'
                                  ? 'var(--accent-verified-bg)'
                                  : 'var(--accent-discrepancy-bg)',
                              border: `1px solid ${
                                selectedInv.auditorSignOff.status === 'approved'
                                  ? 'var(--accent-verified-border)'
                                  : 'var(--accent-discrepancy-border)'
                              }`,
                            }}
                          >
                            {selectedInv.auditorSignOff.status === 'approved'
                              ? 'Auditor Signed Off'
                              : 'Follow-Up Requested'}
                          </span>
                        )}
                      </div>

                      {selectedInv.auditorSignOff && (
                        <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-3.5 space-y-1 text-xs">
                          <p className="font-semibold text-[var(--text-primary)]">
                            Recorded by {selectedInv.auditorSignOff.auditorName} ({selectedInv.auditorSignOff.auditorRole}) ·{' '}
                            {formatUtcShortDateTime(selectedInv.auditorSignOff.signedOffAt)}
                          </p>
                          <p className="text-[var(--text-muted)] leading-relaxed">
                            {selectedInv.auditorSignOff.findings}
                          </p>
                        </div>
                      )}

                      {canSignOff ? (
                        <div className="space-y-3">
                          <textarea
                            rows={3}
                            value={auditorFindings}
                            onChange={(e) => setAuditorFindings(e.target.value)}
                            placeholder="Record independent audit findings, documentary sufficiency assessment, and rationale for sign-off..."
                            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--text-primary)]"
                          />
                          <div className="flex flex-wrap gap-2 justify-end">
                            <button
                              type="button"
                              disabled={!auditorFindings.trim()}
                              onClick={() => handleAuditorSignOff('flagged_further')}
                              className="rounded-[6px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] px-3.5 py-2 text-xs font-semibold text-[var(--accent-discrepancy)] disabled:opacity-40"
                            >
                              Request Follow-Up Review
                            </button>
                            <button
                              type="button"
                              disabled={!auditorFindings.trim()}
                              onClick={() => handleAuditorSignOff('approved')}
                              className="rounded-[6px] bg-[var(--accent-verified)] text-[#0A0E13] px-4 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-40"
                            >
                              Record Independent Sign-Off
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Switch demo role to Independent Auditor or Super Administrator to record formal auditor sign-off.
                        </p>
                      )}
                    </div>

                    {/* Case Activity Log */}
                    <div className="surface-card rounded-[10px] p-5 space-y-3">
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        Case Activity Log ({(selectedInv.activityLog || []).length} entries)
                      </h3>
                      <div className="divide-y divide-[var(--border-hairline)] max-h-64 overflow-y-auto">
                        {(selectedInv.activityLog || []).map((act) => (
                          <div key={act.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                            <div className="space-y-0.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-[var(--text-primary)]">
                                  {act.action}
                                </span>
                                <span className="text-[11px] text-[var(--text-muted)]">
                                  by {act.actorName} ({act.actorRole})
                                </span>
                              </div>
                              {act.note && (
                                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                                  {act.note}
                                </p>
                              )}
                            </div>
                            <span className="font-mono-tabular text-[10px] text-[var(--text-muted)] whitespace-nowrap shrink-0">
                              {formatUtcShortDateTime(act.timestamp)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
