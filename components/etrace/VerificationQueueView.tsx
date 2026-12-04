'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Filter,
  Lock,
  Sparkles,
  User,
} from 'lucide-react';
import { useETrace } from './Providers';
import { DemoDataLabel, SourceClassificationBadge } from './ui';
import {
  computeQueueStage,
  DocumentReviewQueueStage,
  ReviewPriority,
} from '@/lib/data/extraction';
import { canRoleAccessDocument } from '@/lib/data/repository';
import { canPerformAction } from '@/lib/auth/permissions';
import { formatUtcShortDate } from '@/lib/data/format';

const STAGE_ORDER: Array<'Extracted' | 'In review' | 'Awaiting second reviewer' | 'Confirmed'> = [
  'Extracted',
  'In review',
  'Awaiting second reviewer',
  'Confirmed',
];

const STAGE_META: Record<
  DocumentReviewQueueStage,
  { color: string; bg: string; border: string }
> = {
  'Pending extraction': {
    color: 'var(--accent-pending)',
    bg: 'var(--accent-pending-bg)',
    border: 'var(--accent-pending-border)',
  },
  Extracted: {
    color: 'var(--accent-evidence)',
    bg: 'var(--accent-evidence-bg)',
    border: 'var(--accent-evidence-border)',
  },
  'In review': {
    color: 'var(--accent-discrepancy)',
    bg: 'var(--accent-discrepancy-bg)',
    border: 'var(--accent-discrepancy-border)',
  },
  'Awaiting second reviewer': {
    color: 'var(--accent-evidence)',
    bg: 'var(--accent-evidence-bg)',
    border: 'var(--accent-evidence-border)',
  },
  Confirmed: {
    color: 'var(--accent-verified)',
    bg: 'var(--accent-verified-bg)',
    border: 'var(--accent-verified-border)',
  },
};

function formatRelativeAge(isoDate: string, isHydrated: boolean): string {
  if (!isHydrated) {
    return formatUtcShortDate(isoDate);
  }
  const diffMs = Math.max(0, Date.now() - new Date(isoDate).getTime());
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

function PriorityBadge({ priority }: { priority: ReviewPriority }) {
  const palette =
    priority === 'Critical'
      ? {
          color: 'var(--accent-critical)',
          bg: 'var(--accent-critical-bg)',
          border: 'var(--accent-critical-border)',
        }
      : priority === 'High'
      ? {
          color: 'var(--accent-discrepancy)',
          bg: 'var(--accent-discrepancy-bg)',
          border: 'var(--accent-discrepancy-border)',
        }
      : {
          color: 'var(--accent-pending)',
          bg: 'var(--accent-pending-bg)',
          border: 'var(--accent-pending-border)',
        };

  return (
    <span
      className="inline-flex items-center gap-1 rounded-[4px] px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap"
      style={{
        color: palette.color,
        backgroundColor: palette.bg,
        border: `1px solid ${palette.border}`,
      }}
    >
      {priority === 'Critical' && <AlertTriangle className="w-3 h-3 shrink-0" />}
      <span>{priority}</span>
    </span>
  );
}

export function VerificationQueueView() {
  const { snapshot, activeRole, isHydrated } = useETrace();

  const [stageFilter, setStageFilter] = useState<'all' | DocumentReviewQueueStage>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | ReviewPriority>('all');
  const [assigneeFilter, setAssigneeFilter] = useState<string>('all');

  const accessibleDocs = useMemo(
    () =>
      snapshot.documents.filter(
        (d) => d.status !== 'duplicate' && canRoleAccessDocument(activeRole, d.accessLevel)
      ),
    [snapshot.documents, activeRole]
  );

  const hiddenCount = useMemo(
    () =>
      snapshot.documents.filter(
        (d) => d.status !== 'duplicate' && !canRoleAccessDocument(activeRole, d.accessLevel)
      ).length,
    [snapshot.documents, activeRole]
  );

  const queueItems = useMemo(() => {
    return accessibleDocs
      .map((doc) => {
        const session = snapshot.reviewSessions[doc.id];
        const stage = computeQueueStage(session);
        const priority: ReviewPriority =
          session?.priority ??
          (doc.status === 'critical'
            ? 'Critical'
            : doc.status === 'discrepancy' || doc.accessLevel === 'Confidential'
            ? 'High'
            : 'Standard');

        const assignee =
          session?.assigneeName ??
          (priority === 'Critical' ? 'Prof. Samuel Osei' : 'Tunde Adeyemi');

        const fields = session?.fields ?? [];
        const activeFields = fields.filter((f) => f.status !== 'Rejected');
        const confirmedCount = activeFields.filter((f) => f.status === 'Confirmed').length;
        const lowConfCount = fields.filter(
          (f) => f.confidence < 0.85 || f.aiProposedValue === null
        ).length;
        const disagreementCount = fields.filter((f) => f.needsThirdReviewer).length;
        const avgConfidence =
          fields.length > 0
            ? fields.reduce((sum, f) => sum + f.confidence, 0) / fields.length
            : null;
        const minConfidence =
          fields.length > 0
            ? Math.min(...fields.map((f) => f.confidence))
            : null;

        return {
          doc,
          session,
          stage,
          priority,
          assignee,
          ageLabel: formatRelativeAge(session?.extractedAt ?? doc.uploadedAt, isHydrated),
          totalFields: activeFields.length,
          confirmedCount,
          lowConfCount,
          disagreementCount,
          avgConfidence,
          minConfidence,
        };
      })
      .sort((a, b) => {
        const priorityWeight: Record<ReviewPriority, number> = {
          Critical: 0,
          High: 1,
          Standard: 2,
        };
        const stageWeight: Record<DocumentReviewQueueStage, number> = {
          'In review': 0,
          'Awaiting second reviewer': 1,
          Extracted: 2,
          'Pending extraction': 3,
          Confirmed: 4,
        };
        if (stageWeight[a.stage] !== stageWeight[b.stage]) {
          return stageWeight[a.stage] - stageWeight[b.stage];
        }
        return priorityWeight[a.priority] - priorityWeight[b.priority];
      });
  }, [accessibleDocs, snapshot.reviewSessions, isHydrated]);

  const stageCounts = useMemo(() => {
    const counts: Record<DocumentReviewQueueStage, number> = {
      'Pending extraction': 0,
      Extracted: 0,
      'In review': 0,
      'Awaiting second reviewer': 0,
      Confirmed: 0,
    };
    for (const item of queueItems) {
      counts[item.stage] += 1;
    }
    return counts;
  }, [queueItems]);

  const totalSegmented =
    stageCounts.Extracted +
    stageCounts['In review'] +
    stageCounts['Awaiting second reviewer'] +
    stageCounts.Confirmed;

  const assignees = useMemo(
    () => Array.from(new Set(queueItems.map((i) => i.assignee))).sort(),
    [queueItems]
  );

  const filteredItems = useMemo(() => {
    return queueItems.filter((item) => {
      if (stageFilter !== 'all' && item.stage !== stageFilter) return false;
      if (priorityFilter !== 'all' && item.priority !== priorityFilter) return false;
      if (assigneeFilter !== 'all' && item.assignee !== assigneeFilter) return false;
      return true;
    });
  }, [queueItems, stageFilter, priorityFilter, assigneeFilter]);

  const canExtract = canPerformAction(activeRole, 'review_extraction');

  return (
    <div className="space-y-6">
      {/* Progress Overview Across Stages */}
      <section aria-label="Verification Queue Progress" className="surface-card rounded-[8px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              Document Review Pipeline Progress
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              AI proposes. Humans confirm. Nothing uncertain becomes a result.
            </p>
          </div>
          <DemoDataLabel />
        </div>

        {/* Multi-segment progress bar across Extracted, In review, Awaiting second reviewer, Confirmed */}
        <div className="space-y-2">
          <div
            role="progressbar"
            aria-label="Queue progress across review stages"
            aria-valuenow={stageCounts.Confirmed}
            aria-valuemax={Math.max(1, totalSegmented)}
            className="h-3 w-full rounded-full bg-[var(--bg-canvas)] border border-[var(--border-hairline)] overflow-hidden flex"
          >
            {STAGE_ORDER.map((stage) => {
              const count = stageCounts[stage];
              if (count === 0 || totalSegmented === 0) return null;
              const pct = (count / totalSegmented) * 100;
              return (
                <div
                  key={stage}
                  title={`${stage}: ${count}`}
                  style={{
                    width: `${pct}%`,
                    backgroundColor: STAGE_META[stage].color,
                  }}
                  className="h-full transition-all border-r border-[var(--bg-canvas)] last:border-r-0"
                />
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
            {STAGE_ORDER.map((stage) => {
              const meta = STAGE_META[stage];
              const active = stageFilter === stage;
              return (
                <button
                  key={stage}
                  type="button"
                  onClick={() =>
                    setStageFilter((prev) => (prev === stage ? 'all' : stage))
                  }
                  className={`rounded-[6px] border p-2.5 text-left transition-colors ${
                    active
                      ? 'border-[var(--text-primary)] bg-[var(--bg-raised)]'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 hover:bg-[var(--bg-raised)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: meta.color }}
                    />
                    <span className="font-mono-tabular text-base font-semibold text-[var(--text-primary)]">
                      {stageCounts[stage]}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
                    {stage}
                  </p>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() =>
                setStageFilter((prev) =>
                  prev === 'Pending extraction' ? 'all' : 'Pending extraction'
                )
              }
              className={`rounded-[6px] border p-2.5 text-left transition-colors ${
                stageFilter === 'Pending extraction'
                  ? 'border-[var(--text-primary)] bg-[var(--bg-raised)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 hover:bg-[var(--bg-raised)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: STAGE_META['Pending extraction'].color }}
                />
                <span className="font-mono-tabular text-base font-semibold text-[var(--text-primary)]">
                  {stageCounts['Pending extraction']}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] mt-1 truncate">
                Pending extraction
              </p>
            </button>
          </div>
        </div>
      </section>

      {hiddenCount > 0 && (
        <div
          role="status"
          className="rounded-[8px] border border-[var(--accent-discrepancy-border)] bg-[var(--accent-discrepancy-bg)] px-4 py-2.5 flex items-center gap-2 text-xs text-[var(--text-primary)]"
        >
          <Lock className="w-3.5 h-3.5 text-[var(--accent-discrepancy)] shrink-0" />
          <span>
            {hiddenCount} Restricted or Confidential document{hiddenCount > 1 ? 's are' : ' is'} hidden under your active role ({activeRole}).
          </span>
        </div>
      )}

      {/* Filter Bar */}
      <section className="surface-card rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
          <Filter className="w-3.5 h-3.5 text-[var(--accent-evidence)]" />
          <span>Queue Filters</span>
          <span className="font-mono-tabular font-normal text-[var(--text-muted)]">
            ({filteredItems.length} documents)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter queue by review status"
            value={stageFilter}
            onChange={(e) =>
              setStageFilter(e.target.value as 'all' | DocumentReviewQueueStage)
            }
            className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All Review Statuses</option>
            <option value="Extracted">Extracted</option>
            <option value="In review">In review</option>
            <option value="Awaiting second reviewer">Awaiting second reviewer</option>
            <option value="Confirmed">Confirmed</option>
            <option value="Pending extraction">Pending extraction</option>
          </select>

          <select
            aria-label="Filter queue by priority"
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as 'all' | ReviewPriority)
            }
            className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All Priorities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Standard">Standard</option>
          </select>

          <select
            aria-label="Filter queue by assignee"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All Assignees</option>
            {assignees.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* Verification Queue Table */}
      <div className="surface-card rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-muted)]">
                <th className="py-3 px-4 font-medium">Document & Location</th>
                <th className="py-3 px-3 font-medium">Assignee</th>
                <th className="py-3 px-3 font-medium">Priority</th>
                <th className="py-3 px-3 font-medium">Age</th>
                <th className="py-3 px-3 font-medium">Confidence Summary</th>
                <th className="py-3 px-3 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 px-4 text-center text-[var(--text-muted)]">
                    No documents match your active queue filters.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const stageStyle = STAGE_META[item.stage];
                  return (
                    <tr
                      key={item.doc.id}
                      className="hover:bg-[var(--bg-raised)]/40 transition-colors"
                    >
                      <td className="py-3 px-4 min-w-[230px] space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={`/evidence-vault/${item.doc.id}/review`}
                            className="font-mono-tabular font-semibold text-[var(--text-primary)] hover:text-[var(--accent-evidence)]"
                          >
                            {item.doc.documentCode} (v{item.doc.version})
                          </Link>
                          <SourceClassificationBadge
                            classification={item.doc.sourceClassification}
                          />
                        </div>
                        <p className="font-medium text-[var(--text-primary)]">
                          {item.doc.locationLabel}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {item.doc.category}
                        </p>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-[var(--text-primary)]">
                        <span className="inline-flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                          <span>{item.assignee}</span>
                        </span>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <PriorityBadge priority={item.priority} />
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap font-mono-tabular text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{item.ageLabel}</span>
                        </span>
                      </td>

                      <td className="py-3 px-3 min-w-[180px]">
                        {item.avgConfidence === null ? (
                          <span className="text-[11px] text-[var(--text-muted)]">
                            Not extracted yet
                          </span>
                        ) : (
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 font-mono-tabular">
                              <span className="text-[var(--text-primary)] font-semibold">
                                Avg {Math.round(item.avgConfidence * 100)}%
                              </span>
                              <span className="text-[11px] text-[var(--text-muted)]">
                                (Min {Math.round((item.minConfidence ?? 0) * 100)}%)
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[10px]">
                              <span className="text-[var(--accent-verified)]">
                                {item.confirmedCount}/{item.totalFields} confirmed
                              </span>
                              {item.lowConfCount > 0 && (
                                <span className="text-[var(--accent-discrepancy)] font-medium">
                                  {item.lowConfCount} &lt;85%
                                </span>
                              )}
                              {item.disagreementCount > 0 && (
                                <span className="text-[var(--accent-critical)] font-semibold">
                                  {item.disagreementCount} conflict
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                          style={{
                            color: stageStyle.color,
                            backgroundColor: stageStyle.bg,
                            border: `1px solid ${stageStyle.border}`,
                          }}
                        >
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: stageStyle.color }}
                          />
                          <span>{item.stage}</span>
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {item.session ? (
                          <Link
                            href={`/evidence-vault/${item.doc.id}/review`}
                            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-evidence)]"
                          >
                            {item.stage === 'Confirmed' ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-verified)]" />
                                <span>Inspect</span>
                              </>
                            ) : (
                              <>
                                <span>Review</span>
                                <ArrowUpRight className="w-3.5 h-3.5 text-[var(--accent-evidence)]" />
                              </>
                            )}
                          </Link>
                        ) : canExtract ? (
                          <Link
                            href={`/evidence-vault/${item.doc.id}/review?autostart=1`}
                            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] px-3 py-1.5 text-xs font-semibold text-[#0A0E13]"
                          >
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Extract figures</span>
                          </Link>
                        ) : (
                          <Link
                            href={`/evidence-vault/${item.doc.id}`}
                            className="text-xs text-[var(--accent-evidence)] hover:underline"
                          >
                            View
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
