'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useETrace } from './Providers';
import type { Role } from '@/lib/data/types';

interface Row {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: boolean;
}

const ROLES: Role[] = ['Super Administrator', 'Verification Analyst', 'Evidence Collector', 'Independent Auditor', 'Public User'];

/** Administrator-only: assign roles to people who have signed up. */
export function TeamPanel() {
  const { sessionUser } = useETrace();
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/users', { cache: 'no-store' });
    if (!res.ok) {
      setError('Could not load team.');
      return;
    }
    setRows((await res.json()).users);
  }, []);

  useEffect(() => {
    if (sessionUser?.role !== 'Super Administrator') return;
    let live = true;
    fetch('/api/users', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('load'))))
      .then((d) => live && setRows(d.users))
      .catch(() => live && setError('Could not load team.'));
    return () => {
      live = false;
    };
  }, [sessionUser]);

  if (sessionUser?.role !== 'Super Administrator') return null;

  async function patch(id: string, body: { role?: Role; active?: boolean }) {
    setError(null);
    const res = await fetch('/api/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...body }),
    });
    if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? 'Update failed.');
    await load();
  }

  return (
    <section className="surface-card rounded-[20px] p-6 space-y-4" aria-label="Team">
      <h2 className="text-[20px] font-semibold tracking-tight">Team</h2>
      {error && <p role="alert" className="text-[13px] text-[var(--accent-critical)]">{error}</p>}
      <ul className="divide-y divide-[var(--border-hairline)]">
        {rows.map((u) => (
          <li key={u.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[15px] font-medium truncate">
                {u.name} {!u.active && <span className="text-[12px] text-[var(--accent-critical)]">(deactivated)</span>}
              </p>
              <p className="text-[13px] text-[var(--text-muted)] truncate">{u.email}</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label={`Role for ${u.email}`}
                value={u.role}
                disabled={u.id === sessionUser.id}
                onChange={(e) => void patch(u.id, { role: e.target.value as Role })}
                className="rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 py-1.5 text-[13px] disabled:opacity-60"
              >
                {ROLES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
              {u.id !== sessionUser.id && (
                <button
                  type="button"
                  onClick={() => void patch(u.id, { active: !u.active })}
                  className="text-[13px] text-[var(--accent-evidence)]"
                >
                  {u.active ? 'Deactivate' : 'Reactivate'}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
