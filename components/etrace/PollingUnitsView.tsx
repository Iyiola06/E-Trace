'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Search } from 'lucide-react';
import { useETrace } from './Providers';
import { DemoDataLabel, StatusBadge } from './ui';
import { formatNumberEn } from '@/lib/data/format';
import { VerificationStatus } from '@/lib/data/types';

export function PollingUnitsView() {
  const { snapshot, setInspectedUnitId } = useETrace();
  const [query, setQuery] = useState('');
  const [lgaFilter, setLgaFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.pollingUnits.filter((pu) => {
      if (lgaFilter !== 'all' && pu.lgaId !== lgaFilter) return false;
      if (statusFilter !== 'all' && pu.verificationStatus !== statusFilter) return false;
      if (q) {
        const hay = `${pu.code} ${pu.name} ${pu.scenarioLabel ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot.pollingUnits, query, lgaFilter, statusFilter]);

  const getLgaName = (id: string) => snapshot.lgas.find((l) => l.id === id)?.name ?? id;
  const getWardName = (id: string) => snapshot.wards.find((w) => w.id === id)?.name ?? id;

  return (
    <div className="space-y-6">
      <div className="surface-card rounded-[8px] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search
              className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search PU code or polling unit name..."
              className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)]"
            />
          </div>

          <select
            aria-label="Filter by LGA"
            value={lgaFilter}
            onChange={(e) => setLgaFilter(e.target.value)}
            className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All LGAs</option>
            {snapshot.lgas.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by verification status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | VerificationStatus)}
            className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
          >
            <option value="all">All Statuses</option>
            <option value="verified">Verified</option>
            <option value="pending">Pending</option>
            <option value="discrepancy">Discrepancy</option>
            <option value="critical">Critical</option>
            <option value="missing">Missing Doc</option>
            <option value="duplicate">Duplicate</option>
          </select>
        </div>
        <DemoDataLabel />
      </div>

      <div className="surface-card rounded-[8px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)]/40 text-[var(--text-muted)]">
                <th className="py-2.5 px-4 font-medium">PU Code</th>
                <th className="py-2.5 px-3 font-medium">Polling Unit</th>
                <th className="py-2.5 px-3 font-medium">Ward & LGA</th>
                <th className="py-2.5 px-3 font-medium text-right">Registered</th>
                <th className="py-2.5 px-3 font-medium text-right">Accredited</th>
                <th className="py-2.5 px-3 font-medium">Status</th>
                <th className="py-2.5 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-[var(--text-muted)]">
                    No polling units matched your search filters.
                  </td>
                </tr>
              ) : (
                filtered.map((pu) => (
                  <tr key={pu.id} className="hover:bg-[var(--bg-raised)]/40">
                    <td className="py-3 px-4 font-mono-tabular text-[var(--text-primary)] whitespace-nowrap">
                      {pu.code}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-medium text-[var(--text-primary)]">{pu.name}</div>
                      {pu.scenarioLabel && (
                        <div className="text-[11px] text-[var(--accent-discrepancy)]">
                          {pu.scenarioLabel}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-[var(--text-muted)]">
                      {getWardName(pu.wardId)} · {getLgaName(pu.lgaId)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular">
                      {formatNumberEn(pu.registeredVoters)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular">
                      {formatNumberEn(pu.accreditedVoters)}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={pu.verificationStatus} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() => setInspectedUnitId(pu.id)}
                        className="text-xs font-medium text-[var(--accent-evidence)] hover:underline"
                      >
                        Inspect
                      </button>
                      <Link
                        href={`/result-history/${pu.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-verified)] hover:underline"
                      >
                        <span>Timeline</span>
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
