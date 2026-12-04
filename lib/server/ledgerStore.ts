import type { PoolClient } from 'pg';
import { createSeedSnapshot } from '@/lib/data/seed';
import { createBlankSnapshot } from '@/lib/data/blank';
import type { AuditLog, ETraceSnapshot, Role } from '@/lib/data/types';
import { query, withTransaction } from './db';
import { authorizeChange, checkAppendedAttribution, diffAppendOnly, verifyAuditChain } from './ledgerGuard';

const LEDGER_ID = 'main';

/** Demo data is on by default outside production, opt-in with ETRACE_DEMO_DATA=true inside it. */
export function demoDataEnabled(): boolean {
  const flag = process.env.ETRACE_DEMO_DATA;
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}

async function insertAudit(client: PoolClient, entries: AuditLog[], userId: string) {
  for (const e of entries) {
    await client.query(
      `INSERT INTO audit_chain (seq, entry_id, entry_hash, previous_hash, entry, recorded_by)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [e.sequence, e.id, e.entryHash, e.previousHash, JSON.stringify(e), userId]
    );
  }
}

async function readAudit(client: PoolClient | null): Promise<AuditLog[]> {
  const sql = 'SELECT entry FROM audit_chain ORDER BY seq DESC';
  const rows = client ? (await client.query(sql)).rows : await query(sql);
  return rows.map((r) => (r as { entry: AuditLog }).entry);
}

export interface LedgerRead {
  version: number;
  snapshot: ETraceSnapshot;
}

/** Read the ledger, creating it on first use. */
export async function readLedger(userId: string): Promise<LedgerRead> {
  return withTransaction(async (client) => {
    await client.query('LOCK TABLE ledger IN SHARE ROW EXCLUSIVE MODE');
    const found = await client.query('SELECT version, doc FROM ledger WHERE id = $1', [LEDGER_ID]);
    if (found.rows.length === 0) {
      const initial = demoDataEnabled() ? createSeedSnapshot() : createBlankSnapshot();
      const { auditLogs, ...rest } = initial;
      await client.query('INSERT INTO ledger (id, version, doc, updated_by) VALUES ($1,1,$2,$3)', [
        LEDGER_ID,
        JSON.stringify(rest),
        userId,
      ]);
      await insertAudit(client, auditLogs, userId);
      return { version: 1, snapshot: { ...initial, auditLogs } };
    }
    const audit = await readAudit(client);
    return {
      version: found.rows[0].version as number,
      snapshot: { ...(found.rows[0].doc as Omit<ETraceSnapshot, 'auditLogs'>), auditLogs: audit },
    };
  });
}

export type WriteResult =
  | { ok: true; version: number }
  | { ok: false; status: 400 | 403 | 409 | 422; error: string; currentVersion?: number };

/** Apply a client snapshot after the server-side guard accepts it. */
export async function writeLedger(params: {
  userId: string;
  role: Role;
  baseVersion: number;
  snapshot: ETraceSnapshot;
}): Promise<WriteResult> {
  const { userId, role, baseVersion, snapshot } = params;

  return withTransaction(async (client): Promise<WriteResult> => {
    const row = await client.query('SELECT version, doc FROM ledger WHERE id = $1 FOR UPDATE', [LEDGER_ID]);
    if (row.rows.length === 0) return { ok: false, status: 400, error: 'Ledger not initialised.' };
    const current = row.rows[0].version as number;
    if (baseVersion !== current) {
      return { ok: false, status: 409, error: 'Ledger changed since you loaded it.', currentVersion: current };
    }

    // 1. The incoming chain must be internally valid.
    const chain = verifyAuditChain(snapshot.auditLogs);
    if (!chain.valid) {
      return { ok: false, status: 422, error: `Audit chain invalid: ${chain.reason}` };
    }
    // 2. Stored history must be an untouched prefix.
    const storedRows = await client.query('SELECT seq AS sequence, entry_hash AS "entryHash" FROM audit_chain ORDER BY seq');
    const diff = diffAppendOnly(storedRows.rows, snapshot.auditLogs);
    if (!diff.ok) return { ok: false, status: 422, error: diff.error };
    // 3. New entries must be attributed to the real signed-in role.
    const attribution = checkAppendedAttribution(diff.appended, role);
    if (attribution) return { ok: false, status: 403, error: attribution };
    // 4. Role must be allowed to change the collections that changed.
    const { auditLogs: _a, ...nextDoc } = snapshot;
    void _a;
    const prevSnap = { ...(row.rows[0].doc as Omit<ETraceSnapshot, 'auditLogs'>), auditLogs: [] } as ETraceSnapshot;
    const denied = authorizeChange(role, prevSnap, { ...nextDoc, auditLogs: [] } as ETraceSnapshot);
    if (denied) return { ok: false, status: 403, error: denied };

    await insertAudit(client, diff.appended, userId);
    await client.query('UPDATE ledger SET version = version + 1, doc = $2, updated_at = now(), updated_by = $3 WHERE id = $1', [
      LEDGER_ID,
      JSON.stringify(nextDoc),
      userId,
    ]);
    return { ok: true, version: current + 1 };
  });
}
