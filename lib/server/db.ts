import { Pool, type PoolClient } from 'pg';
import { getEnv } from './env';

declare global {
  // eslint-disable-next-line no-var
  var __etracePool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __etraceSchemaReady: Promise<void> | undefined;
}

export function getPool(): Pool {
  if (!globalThis.__etracePool) {
    const env = getEnv();
    globalThis.__etracePool = new Pool({
      connectionString: env.databaseUrl,
      max: 10,
      ssl: env.pgSsl ? { rejectUnauthorized: false } : undefined,
    });
  }
  return globalThis.__etracePool;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  active        BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ledger (
  id         TEXT PRIMARY KEY,
  version    INTEGER NOT NULL,
  doc        JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by TEXT
);

-- Authoritative, append-only audit chain. Triggers below forbid UPDATE/DELETE.
CREATE TABLE IF NOT EXISTS audit_chain (
  seq           INTEGER PRIMARY KEY,
  entry_id      TEXT NOT NULL,
  entry_hash    TEXT NOT NULL,
  previous_hash TEXT NOT NULL,
  entry         JSONB NOT NULL,
  recorded_by   TEXT,
  recorded_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_limits (
  key      TEXT PRIMARY KEY,
  count    INTEGER NOT NULL,
  reset_at TIMESTAMPTZ NOT NULL
);

-- Write-once evidence blobs, addressed by SHA-256 computed server-side.
CREATE TABLE IF NOT EXISTS evidence_blobs (
  sha256      TEXT PRIMARY KEY,
  mime_type   TEXT NOT NULL,
  byte_length INTEGER NOT NULL,
  bytes       BYTEA NOT NULL,
  uploaded_by TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION etrace_forbid_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'E-TRACE: % on % is forbidden (append-only / write-once)', TG_OP, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'audit_chain_immutable') THEN
    CREATE TRIGGER audit_chain_immutable BEFORE UPDATE OR DELETE ON audit_chain
      FOR EACH ROW EXECUTE FUNCTION etrace_forbid_mutation();
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'evidence_blobs_immutable') THEN
    CREATE TRIGGER evidence_blobs_immutable BEFORE UPDATE OR DELETE ON evidence_blobs
      FOR EACH ROW EXECUTE FUNCTION etrace_forbid_mutation();
  END IF;
END $$;
`;

/** Idempotent schema bootstrap; safe to call on every request. */
export function ensureSchema(): Promise<void> {
  if (!globalThis.__etraceSchemaReady) {
    globalThis.__etraceSchemaReady = (async () => {
      const client = await getPool().connect();
      try {
        // Serialise concurrent bootstraps across instances.
        await client.query('SELECT pg_advisory_lock(727274)');
        await client.query(SCHEMA);
        await client.query('SELECT pg_advisory_unlock(727274)');
      } finally {
        client.release();
      }
    })().catch((err) => {
      globalThis.__etraceSchemaReady = undefined;
      throw err;
    });
  }
  return globalThis.__etraceSchemaReady;
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function query<T extends Record<string, unknown> = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  await ensureSchema();
  const res = await getPool().query(text, params);
  return res.rows as T[];
}
