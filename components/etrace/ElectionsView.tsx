'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useETrace } from './Providers';
import { NewElectionWizard } from './NewElectionWizard';
import { formatNumberEn } from '@/lib/data/format';

export function ElectionsView() {
  const { snapshot, allElections, activeElectionId, setActiveElectionId, activeRole, setElectionArchived, deleteElection } = useETrace();
  const [showArchived, setShowArchived] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const isAdmin = activeRole === 'Super Administrator';
  const archivedCount = allElections.filter((e) => e.status === 'archived').length;
  const visible = allElections.filter((e) => showArchived || e.status !== 'archived');
  const router = useRouter();
  const [wizardOpen, setWizardOpen] = useState(false);

  // `snapshot` is scoped to the active election; derive per-election stats from the full list via ids.
  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setWizardOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-[var(--accent-verified)] px-5 py-2.5 text-[14px] font-semibold"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          New election
        </button>
      </div>

      {message && <p role="alert" className="rounded-[10px] bg-[var(--bg-raised)] px-4 py-3 text-[14px]">{message}</p>}
      {archivedCount > 0 && (
        <label className="flex items-center gap-2 text-[13px] text-[var(--text-muted)]">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived ({archivedCount})
        </label>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {visible.map((el) => {
          const isActive = el.id === activeElectionId;
          const units = isActive ? snapshot.pollingUnits : [];
          const verified = units.filter((u) => u.verificationStatus === 'verified').length;
          const pct = units.length ? Math.round((verified / units.length) * 100) : 0;
          const archived = el.status === 'archived';
          return (
            <div key={el.id} className={archived ? 'opacity-70' : ''}>
            <button
              type="button"
              onClick={() => {
                setActiveElectionId(el.id);
                router.push('/overview');
              }}
              className="surface-card rounded-[20px] p-6 text-left hover:-translate-y-0.5 transition-transform group"
            >
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[var(--text-muted)]">
                  {el.electionType} · {new Date(el.electionDate).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}
                </span>
                {archived && <span className="rounded-full bg-[var(--bg-raised)] px-2.5 py-0.5 text-[12px] font-semibold">Archived</span>}
                {isActive && !archived && (
                  <span className="rounded-full bg-[var(--accent-verified-bg)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--accent-verified)]">
                    Active
                  </span>
                )}
              </div>
              <h2 className="mt-3 text-[22px] font-semibold tracking-tight leading-snug">{el.title}</h2>
              {isActive && (
                <>
                  <div className="mt-5 h-1.5 w-full rounded-full bg-[var(--bg-raised)] overflow-hidden">
                    <div className="h-full rounded-full bg-[var(--accent-verified)]" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[13px] text-[var(--text-muted)]">
                    <span>
                      {formatNumberEn(units.length)} polling units · {snapshot.lgas.length} LGAs
                    </span>
                    <span className="inline-flex items-center gap-1 text-[var(--accent-evidence)] font-medium">
                      Open <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </>
              )}
              {!isActive && (
                <p className="mt-5 text-[13px] text-[var(--accent-evidence)] font-medium inline-flex items-center gap-1">
                  Switch to this election <ArrowUpRight className="w-3.5 h-3.5" />
                </p>
              )}
            </button>
            {isAdmin && (
              <div className="mt-2 flex gap-4 px-2 text-[13px]">
                <button
                  type="button"
                  className="font-medium text-[var(--accent-evidence)]"
                  onClick={() => { setMessage(null); setElectionArchived(el.id, !archived); }}
                >
                  {archived ? 'Restore' : 'Archive'}
                </button>
                <button
                  type="button"
                  className="font-medium text-[var(--accent-discrepancy)]"
                  onClick={() => {
                    if (!window.confirm(`Delete "${el.title}"? This only works for elections with no evidence, and cannot be undone.`)) return;
                    try { deleteElection(el.id); setMessage(null); } catch (e) { setMessage(e instanceof Error ? e.message : 'Could not delete.'); }
                  }}
                >
                  Delete
                </button>
              </div>
            )}
            </div>
          );
        })}

        <button
          type="button"
          onClick={() => setWizardOpen(true)}
          className="rounded-[20px] border-2 border-dashed border-[var(--border-hairline)] p-6 text-left text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent-verified)] min-h-[160px] flex flex-col items-center justify-center gap-2"
        >
          <span className="w-10 h-10 rounded-full bg-[var(--bg-raised)] flex items-center justify-center">
            <Plus className="w-5 h-5" />
          </span>
          <span className="text-[15px] font-medium">Start a new election</span>
        </button>
      </div>

      <NewElectionWizard open={wizardOpen} onClose={() => setWizardOpen(false)} />
      <p className="text-center text-[12px] text-[var(--text-muted)]">
        <Link href="/governance" className="hover:underline">How independence is protected</Link>
      </p>
    </div>
  );
}
