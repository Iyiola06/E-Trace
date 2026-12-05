import { Pool } from 'pg';
import { SCHEMA } from '../lib/server/schema';

/** Applies the schema using DATABASE_ADMIN_URL (owner role), falling back to DATABASE_URL. */
const url = process.env.DATABASE_ADMIN_URL || process.env.DATABASE_URL;
if (!url) {
  console.error('Set DATABASE_ADMIN_URL (or DATABASE_URL).');
  process.exit(1);
}
const pool = new Pool({ connectionString: url, ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : undefined });
(async () => {
  const c = await pool.connect();
  try {
    await c.query('SELECT pg_advisory_lock(727274)');
    await c.query(SCHEMA);
    await c.query('SELECT pg_advisory_unlock(727274)');
    console.log('Schema is up to date.');
  } finally {
    c.release();
    await pool.end();
  }
})().catch((e) => {
  console.error('Migration failed:', e.message);
  process.exit(1);
});
