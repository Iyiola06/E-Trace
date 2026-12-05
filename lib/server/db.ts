import { Pool, type PoolClient } from 'pg';
import { getEnv } from './env';
import { SCHEMA } from './schema';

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


/** Idempotent schema bootstrap; safe to call on every request. */
export function ensureSchema(): Promise<void> {
  // Production with a restricted DB role: run `npm run db:migrate` once as the owner, then set ETRACE_AUTO_SCHEMA=false.
  if (process.env.ETRACE_AUTO_SCHEMA === 'false') return Promise.resolve();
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
