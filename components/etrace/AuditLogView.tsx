'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Download,
  Filter,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useETrace } from './Providers';
import { ChainIntegrityIndicator, DemoDataLabel, HashChip } from './ui';
import { TermTooltip } from './TermTooltip';
import { verifyAuditLogChain } from '@/lib/data/crypto';
import { AuditLog, Role } from '@/lib/data/types';

const ROLES: Role[] = [
  'Super Administrator',
  'Evidence Collector',
  'Verification Analyst',
  'Independent Auditor',
  'Public User',
];

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function AuditLogView() {
  const { snapshot } = useETrace();

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [targetTypeFilter, setTargetTypeFilter] = useState<'all' | AuditLog['targetType']>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [chainReport, setChainReport] = useState<ReturnType<typeof verifyAuditLogChain> | null>(
    null
  );

  const uniqueActions = useMemo(() => {
    const set = new Set(snapshot.auditLogs.map((a) => a.action));
    return Array.from(set).sort();
  }, [snapshot.auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return snapshot.auditLogs.filter((entry) => {
      if (roleFilter !== 'all' && entry.actorRole !== roleFilter) return false;
      if (actionFilter !== 'all' && entry.action !== actionFilter) return false;
      if (targetTypeFilter !== 'all' && entry.targetType !== targetTypeFilter) return false;
      if (dateFrom && entry.timestamp.slice(0, 10) < dateFrom) return false;
      if (dateTo && entry.timestamp.slice(0, 10) > dateTo) return false;

      if (q) {
        const hay = `${entry.id} ${entry.actorName} ${entry.actorRole} ${entry.action} ${entry.targetId} ${entry.detail} ${entry.previousHash} ${entry.entryHash}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    snapshot.auditLogs,
    searchQuery,
    roleFilter,
    actionFilter,
    targetTypeFilter,
    dateFrom,
    dateTo,
  ]);

  const liveChain = useMemo(
    () => verifyAuditLogChain(snapshot.auditLogs),
    [snapshot.auditLogs]
  );

  const handleRecomputeChain = () => {
    setChainReport(verifyAuditLogChain(snapshot.auditLogs));
  };

  const handleExportCsv = () => {
    const headers = [
      'sequence',
      'id',
      'timestamp',
      'actor_name',
      'actor_role',
      'action',
      'target_type',
      'target_id',
      'detail',
      'previous_hash',
      'entry_hash',
    ];
    const rows = filteredLogs.map((e) =>
      [
        e.sequence,
        e.id,
        e.timestamp,
        e.actorName,
        e.actorRole,
        e.action,
        e.targetType,
        e.targetId,
        e.detail,
        e.previousHash,
        e.entryHash,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `etrace-audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setRoleFilter('all');
    setActionFilter('all');
    setTargetTypeFilter('all');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <div className="space-y-6">
      {/* Chain Integrity Banner & CSV Export */}
      <div className="surface-card rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <ChainIntegrityIndicator logs={snapshot.auditLogs} />
            <TermTooltip termId="chain-integrity" />
          </span>
          <HashChip hash={liveChain.headHash} label="Chain Head" />
          <DemoDataLabel />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRecomputeChain}
            className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border-hairline)]/40"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[var(--accent-verified)]" aria-hidden="true" />
            <span>Verify Hash Chain</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-verified)] px-4 py-2 text-xs font-semibold text-[#0A0E13] hover:opacity-90"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV ({filteredLogs.length})</span>
          </button>
        </div>
      </div>

      {chainReport && (
        <div
          role="status"
          className="rounded-[8px] border p-3.5 flex items-center justify-between gap-3 text-xs"
          style={{
            color: chainReport.valid ? 'var(--accent-verified)' : 'var(--accent-critical)',
            backgroundColor: chainReport.valid
              ? 'var(--accent-verified-bg)'
              : 'var(--accent-critical-bg)',
            borderColor: chainReport.valid
              ? 'var(--accent-verified-border)'
              : 'var(--accent-critical-border)',
          }}
        >
          <div className="flex items-center gap-2">
            {chainReport.valid ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            )}
            <span>
              {chainReport.valid
                ? `Verified all ${chainReport.checkedCount} sequential SHA-256 log links from genesis block to head.`
                : `Chain break detected at ${chainReport.brokenEntryId}: ${chainReport.reason}`}
            </span>
          </div>
          <HashChip hash={chainReport.headHash} label="Head" />
        </div>
      )}

      {/* Filter Controls */}
      <section aria-label="Audit Log Filters" className="surface-card rounded-[8px] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
            <Filter className="w-3.5 h-3.5 text-[var(--accent-evidence)]" aria-hidden="true" />
            <span>Filter Audit Entries</span>
            <span className="font-mono-tabular text-[var(--text-muted)] font-normal">
              ({filteredLogs.length} of {snapshot.auditLogs.length})
            </span>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] underline"
          >
            Clear filters
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-2.5 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search actor, target, action, or hash..."
              aria-label="Search audit log"
              className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)]"
            />
          </div>

          <select
            aria-label="Filter by actor role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'all' | Role)}
            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All Roles</option>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by action"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All Actions</option>
            {uniqueActions.map((act) => (
              <option key={act} value={act}>
                {act}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by target type"
            value={targetTypeFilter}
            onChange={(e) =>
              setTargetTypeFilter(e.target.value as 'all' | AuditLog['targetType'])
            }
            className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All Targets</option>
            <option value="document">document</option>
            <option value="claim">claim</option>
            <option value="discrepancy">discrepancy</option>
            <option value="investigation">investigation</option>
            <option value="system">system</option>
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              aria-label="From date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-1/2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            />
            <input
              type="date"
              aria-label="To date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-1/2 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2 py-1.5 text-xs text-[var(--text-primary)]"
            />
          </div>
        </div>
      </section>

      {/* Audit Log Ledger Table */}
      <div className="surface-card rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--text-muted)]">
                <th className="py-3 px-4 font-medium">Seq</th>
                <th className="py-3 px-3 font-medium">Timestamp</th>
                <th className="py-3 px-3 font-medium">Actor & Role</th>
                <th className="py-3 px-3 font-medium">Action & Detail</th>
                <th className="py-3 px-3 font-medium">Target</th>
                <th className="py-3 px-3 font-medium">Previous Hash</th>
                <th className="py-3 px-4 font-medium">Entry Hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredLogs.map((entry) => (
                <tr key={entry.id} className="hover:bg-[var(--bg-raised)]/45">
                  <td className="py-3 px-4 font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
                    #{String(entry.sequence).padStart(3, '0')}
                  </td>
                  <td className="py-3 px-3 font-mono-tabular text-[var(--text-muted)] whitespace-nowrap">
                    {new Date(entry.timestamp).toLocaleString('en-GB', {
                      dateStyle: 'short',
                      timeStyle: 'medium',
                    })}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <p className="font-medium text-[var(--text-primary)]">{entry.actorName}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">{entry.actorRole}</p>
                  </td>
                  <td className="py-3 px-3 min-w-[240px]">
                    <p className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                      {entry.action}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
                      {entry.detail}
                    </p>
                  </td>
                  <td className="py-3 px-3 font-mono-tabular whitespace-nowrap">
                    {entry.targetType === 'document' ? (
                      <Link
                        href={`/evidence-vault/${entry.targetId}`}
                        className="text-[var(--accent-evidence)] hover:underline"
                      >
                        {entry.targetId}
                      </Link>
                    ) : (
                      <span className="text-[var(--text-muted)]">
                        {entry.targetType}:{entry.targetId}
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    <HashChip hash={entry.previousHash} />
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <HashChip hash={entry.entryHash} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
