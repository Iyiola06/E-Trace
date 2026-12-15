/**
 * Copies all E-TRACE data from one Postgres to another (e.g. Supabase -> Azure Database for PostgreSQL).
 *
 *   SOURCE_DATABASE_URL="postgres://...supabase..." \
 *   TARGET_DATABASE_URL="postgres://...azure..." \
 *   npm run db:copy
 *
 * - Creates the schema on the target first (same idempotent SCHEMA as the app).
 * - Copies users, ledger, audit_chain (in sequence order) and evidence_blobs. rate_limits is transient and skipped.
 * - Safe to re-run: existing rows are left untouched (ON CONFLICT DO NOTHING), so an interrupted copy can resume.
 * - Read-only on the source. Never updates or deletes anything on the target, so the append-only triggers are respected.
 * - Ends by checking row counts and that the audit chain's latest hash matches on both sides.
 * TLS is on for both connections unless SOURCE_PGSSL / TARGET_PGSSL is "false".
 */
import { Pool } from 'pg';
import { SCHEMA } from '../lib/server/schema';

const source = process.env.SOURCE_DATABASE_URL;
const target = process.env.TARGET_DATABASE_URL;
if (!source || !target) {
  console.error('Set SOURCE_DATABASE_URL and TARGET_DATABASE_URL.');
  process.exit(1);
}
const ssl = (flag: string | undefined) => (flag === 'false' ? undefined : { rejectUnauthorized: false });
const src = new Pool({ connectionString: source, ssl: ssl(process.env.SOURCE_PGSSL), max: 2 });
const dst = new Pool({ connectionString: target, ssl: ssl(process.env.TARGET_PGSSL), max: 2 });

/** Table, primary key, and rows per batch (blobs are up to 25 MB each, so they go a few at a time). */
const TABLES: Array<[table: string, pk: string, batch: number]> = [
  ['users', 'id', 500],
  ['ledger', 'id', 5],
  ['audit_chain', 'seq', 500],
  ['evidence_blobs', 'sha256', 4],
];

async function columns(pool: Pool, table: string): Promise<string[]> {
  const r = await pool.query(
    `SELECT column_name FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name = $1 ORDER BY ordinal_position`,
    [table]
  );
  return r.rows.map((x) => x.column_name as string);
}

async function copyTable(table: string, pk: string, batch: number) {
  const srcCols = await columns(src, table);
  if (!srcCols.length) {
    console.log(`- ${table}: not on source, skipped`);
    return;
  }
  const dstCols = new Set(await columns(dst, table));
  const cols = srcCols.filter((c) => dstCols.has(c));
  const colList = cols.map((c) => `"${c}"`).join(', ');
  const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
  const insert = `INSERT INTO ${table} (${colList}) VALUES (${placeholders}) ON CONFLICT ("${pk}") DO NOTHING`;

  let last: unknown = null;
  let copied = 0;
  let seen = 0;
  for (;;) {
    const page = await src.query(
      last === null
        ? `SELECT ${colList} FROM ${table} ORDER BY "${pk}" LIMIT ${batch}`
        : `SELECT ${colList} FROM ${table} WHERE "${pk}" > $1 ORDER BY "${pk}" LIMIT ${batch}`,
      last === null ? [] : [last]
    );
    if (!page.rows.length) break;
    const client = await dst.connect();
    try {
      await client.query('BEGIN');
      for (const row of page.rows) {
        // jsonb columns come back parsed; send them back as JSON text.
        const values = cols.map((c) =>
          row[c] !== null && typeof row[c] === 'object' && !(row[c] instanceof Date) && !Buffer.isBuffer(row[c])
            ? JSON.stringify(row[c])
            : row[c]
        );
        const res = await client.query(insert, values);
        copied += res.rowCount ?? 0;
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined);
      throw err;
    } finally {
      client.release();
    }
    seen += page.rows.length;
    last = page.rows[page.rows.length - 1][pk];
    process.stdout.write(`\r- ${table}: ${seen} read, ${copied} new`);
  }
  process.stdout.write(`\r- ${table}: ${seen} read, ${copied} new\n`);
}

async function verify(): Promise<boolean> {
  let ok = true;
  for (const [table] of TABLES) {
    const [a, b] = await Promise.all([
      src.query(`SELECT count(*)::int AS n FROM ${table}`).catch(() => ({ rows: [{ n: 0 }] })),
      dst.query(`SELECT count(*)::int AS n FROM ${table}`),
    ]);
    const same = a.rows[0].n === b.rows[0].n;
    ok &&= same;
    console.log(`  ${same ? 'OK ' : 'DIFF'} ${table}: source ${a.rows[0].n}, target ${b.rows[0].n}`);
  }
  const tip = `SELECT seq, entry_hash FROM audit_chain ORDER BY seq DESC LIMIT 1`;
  const [ta, tb] = await Promise.all([src.query(tip), dst.query(tip)]);
  const ha = ta.rows[0]?.entry_hash ?? '(empty)';
  const hb = tb.rows[0]?.entry_hash ?? '(empty)';
  ok &&= ha === hb;
  console.log(`  ${ha === hb ? 'OK ' : 'DIFF'} audit chain tip: ${String(ha).slice(0, 16)}… / ${String(hb).slice(0, 16)}…`);
  return ok;
}

(async () => {
  console.log('Preparing schema on target…');
  const c = await dst.connect();
  try {
    await c.query('SELECT pg_advisory_lock(727274)');
    await c.query(SCHEMA);
    await c.query('SELECT pg_advisory_unlock(727274)');
  } finally {
    c.release();
  }
  console.log('Copying…');
  for (const [table, pk, batch] of TABLES) await copyTable(table, pk, batch);
  console.log('Verifying…');
  const ok = await verify();
  await Promise.all([src.end(), dst.end()]);
  console.log(ok ? 'Done. Target matches source.' : 'Finished with differences; see above.');
  process.exit(ok ? 0 : 2);
})().catch(async (e) => {
  console.error('\nCopy failed:', e instanceof Error ? e.message : e);
  await Promise.allSettled([src.end(), dst.end()]);
  process.exit(1);
});
