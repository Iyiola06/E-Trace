'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, MapPin, ShieldCheck, Vote } from 'lucide-react';
import { useETrace } from './Providers';
import { DemoDataLabel, StatusBadge } from './ui';
import { formatNumberEn } from '@/lib/data/format';

export function ElectionsView() {
  const { snapshot, activeElectionId, setActiveElectionId } = useETrace();

  return (
    <div className="space-y-6">
      <div className="surface-card rounded-[8px] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
          <DemoDataLabel />
          <span>Monitored election workspaces and jurisdiction hierarchies</span>
        </div>
        <Link
          href="/governance"
          className="text-xs font-medium text-[var(--accent-evidence)] hover:underline"
        >
          Read Independence & Governance Policy
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-5">
        {snapshot.elections.map((el) => {
          const state = snapshot.states.find((s) => s.id === el.stateId);
          const lgas = snapshot.lgas.filter((l) => l.stateId === el.stateId);
          const units = snapshot.pollingUnits.filter((u) => u.stateId === el.stateId);
          const verifiedCount = units.filter((u) => u.verificationStatus === 'verified').length;
          const isSelected = activeElectionId === el.id;

          return (
            <div
              key={el.id}
              className="surface-card rounded-[10px] p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-[4px] border border-[var(--accent-verified-border)] bg-[var(--accent-verified-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-verified)]">
                      <Vote className="w-3 h-3" aria-hidden="true" />
                      <span>{el.electionType}</span>
                    </span>
                    <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                      {el.electionDate}
                    </span>
                    <DemoDataLabel />
                  </div>
                  <h2 className="font-serif-display text-2xl sm:text-3xl text-[var(--text-primary)]">
                    {el.title}
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    {state?.name ?? 'Kora State'} · {state ? formatNumberEn(state.registeredVoters) : '0'} registered voters · {lgas.length} LGAs · {units.length} sampled polling units
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveElectionId(el.id)}
                    className={`rounded-[6px] px-3.5 py-2 text-xs font-semibold ${
                      isSelected
                        ? 'bg-[var(--accent-verified)] text-[#0A0E13]'
                        : 'border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                    }`}
                  >
                    {isSelected ? 'Active Election' : 'Select Election'}
                  </button>
                  <Link
                    href="/overview"
                    className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-verified)]"
                  >
                    <span>Open Dashboard</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {lgas.map((lga) => {
                  const lgaWards = snapshot.wards.filter((w) => w.lgaId === lga.id);
                  const lgaUnits = units.filter((u) => u.lgaId === lga.id);
                  const lgaVerified = lgaUnits.filter((u) => u.verificationStatus === 'verified').length;
                  return (
                    <div
                      key={lga.id}
                      className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-[var(--text-primary)]">
                          {lga.name}
                        </span>
                        <span className="font-mono-tabular text-xs text-[var(--accent-evidence)]">
                          {lga.code}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        {lgaWards.length} Wards · {lgaUnits.length} Sampled Units · {lgaVerified} Verified
                      </p>
                      <div className="pt-1 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                        <MapPin className="w-3 h-3 text-[var(--accent-verified)]" aria-hidden="true" />
                        <span>{lgaWards.map((w) => w.name).join(', ')}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-hairline)] text-xs text-[var(--text-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[var(--accent-verified)]" aria-hidden="true" />
                  <span>
                    {verifiedCount} of {units.length} units verified · {snapshot.discrepancies.length} discrepancy leads logged
                  </span>
                </span>
                <div className="flex items-center gap-3">
                  <StatusBadge status="verified" />
                  <Link
                    href="/polling-units"
                    className="font-medium text-[var(--accent-evidence)] hover:underline"
                  >
                    Browse All 40 Polling Units →
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
