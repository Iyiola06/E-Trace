'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowUpRight,
  History,
  Scale,
  Search,
} from 'lucide-react';
import { useETrace } from './Providers';
import { DemoDataLabel, StatusBadge } from './ui';
import { formatNumberEn } from '@/lib/data/format';
import { InvestigationStatusLabel } from '@/lib/data/types';

export function ResultHistoryIndexView() {
  const { snapshot, verificationAlerts } = useETrace();
  const [query, setQuery] = useState('');
  const [lgaFilter, setLgaFilter] = useState('all');
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  const filteredUnits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.pollingUnits.filter((pu) => {
      if (lgaFilter !== 'all' && pu.lgaId !== lgaFilter) return false;
      const alertsCount = verificationAlerts.filter((a) => a.pollingUnitId === pu.id).length;
      if (onlyFlagged && alertsCount === 0 && !pu.scenarioTag) return false;
      if (!q) return true;
      return (
        pu.name.toLowerCase().includes(q) ||
        pu.code.toLowerCase().includes(q) ||
        (pu.scenarioLabel?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [snapshot.pollingUnits, verificationAlerts, query, lgaFilter, onlyFlagged]);

  const featuredUnits = useMemo(
    () => snapshot.pollingUnits.filter((u) => Boolean(u.scenarioTag)),
    [snapshot.pollingUnits]
  );

  const getWardName = (wardId: string) =>
    snapshot.wards.find((w) => w.id === wardId)?.name ?? wardId;
  const getLgaName = (lgaId: string) =>
    snapshot.lgas.find((l) => l.id === lgaId)?.name ?? lgaId;

  const getUnitInvestigationStatus = (puId: string): InvestigationStatusLabel => {
    if (snapshot.unitInvestigationStatus?.[puId]) {
      return snapshot.unitInvestigationStatus[puId];
    }
    const alert = verificationAlerts.find((a) => a.pollingUnitId === puId);
    return alert ? alert.status : 'Not flagged';
  };

  return (
    <div className="space-y-6">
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
        </div>
        <DemoDataLabel />
      </div>

      {/* Featured Forensic Reconstruction Showcase Strip */}
      <section aria-label="Featured Forensic Cases" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif-display text-2xl text-[var(--text-primary)]">
              Featured Traceability Reconstructions
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Direct entry points into documented stage variances, arithmetic checks, and verified chains
            </p>
          </div>
          <Link
            href="/result-history/pu-006"
            className="inline-flex items-center gap-1.5 rounded-[6px] bg-[var(--accent-discrepancy-bg)] border border-[var(--accent-discrepancy-border)] px-3 py-1.5 text-xs font-medium text-[var(--accent-discrepancy)] hover:opacity-90"
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Open PU-006 (+100 Showcase)</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {featuredUnits.map((pu) => {
            const unitAlerts = verificationAlerts.filter((a) => a.pollingUnitId === pu.id);
            const invStatus = getUnitInvestigationStatus(pu.id);
            return (
              <Link
                key={pu.id}
                href={`/result-history/${pu.id}`}
                className="surface-card rounded-[8px] p-4 hover:bg-[var(--bg-raised)]/60 transition-colors flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs font-semibold text-[var(--accent-evidence)]">
                      {pu.code}
                    </span>
                    <StatusBadge status={pu.verificationStatus} />
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {pu.name}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    {pu.scenarioLabel} · {getLgaName(pu.lgaId)}
                  </p>
                </div>

                <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-muted)]">
                    Status: <strong className="text-[var(--text-primary)]">{invStatus}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-[var(--accent-evidence)]">
                    <span>{unitAlerts.length} alert{unitAlerts.length === 1 ? '' : 's'}</span>
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Searchable Polling Unit Index Table */}
      <section className="surface-card rounded-[8px] overflow-hidden">
        <div className="p-4 border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search
              className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by polling unit code, name, or scenario..."
              aria-label="Search polling units for result history"
              className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] pl-8 pr-3 py-1.5 text-xs text-[var(--text-primary)]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter by LGA"
              value={lgaFilter}
              onChange={(e) => setLgaFilter(e.target.value)}
              className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
            >
              <option value="all">All LGAs ({snapshot.lgas.length})</option>
              {snapshot.lgas.map((lga) => (
                <option key={lga.id} value={lga.id}>
                  {lga.name}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 text-xs text-[var(--text-muted)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyFlagged}
                onChange={(e) => setOnlyFlagged(e.target.checked)}
                className="rounded border-[var(--border-hairline)]"
              />
              <span>Flagged units only</span>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] bg-[var(--bg-raised)]/50 text-[var(--text-muted)]">
                <th className="py-2.5 px-4 font-medium">Unit Code</th>
                <th className="py-2.5 px-3 font-medium">Polling Unit</th>
                <th className="py-2.5 px-3 font-medium">LGA / Ward</th>
                <th className="py-2.5 px-3 font-medium text-right">Accredited</th>
                <th className="py-2.5 px-3 font-medium">Verification</th>
                <th className="py-2.5 px-3 font-medium">Investigation</th>
                <th className="py-2.5 px-4 font-medium text-right">Traceability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredUnits.map((pu) => {
                const alertsCount = verificationAlerts.filter(
                  (a) => a.pollingUnitId === pu.id
                ).length;
                const invStatus = getUnitInvestigationStatus(pu.id);
                return (
                  <tr key={pu.id} className="hover:bg-[var(--bg-raised)]/40">
                    <td className="py-3 px-4 font-mono-tabular text-[var(--accent-evidence)] whitespace-nowrap">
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
                    <td className="py-3 px-3 text-[var(--text-muted)] whitespace-nowrap">
                      {getLgaName(pu.lgaId)} · {getWardName(pu.wardId)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-tabular text-[var(--text-primary)]">
                      {formatNumberEn(pu.accreditedVoters)}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={pu.verificationStatus} />
                    </td>
                    <td className="py-3 px-3 text-[var(--text-primary)] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        {alertsCount > 0 && (
                          <AlertTriangle
                            className="w-3.5 h-3.5 text-[var(--accent-discrepancy)]"
                            aria-hidden="true"
                          />
                        )}
                        <span>{invStatus}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <Link
                        href={`/result-history/${pu.id}`}
                        className="inline-flex items-center gap-1 text-[var(--accent-evidence)] hover:underline font-medium"
                      >
                        <span>Reconstruct</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
