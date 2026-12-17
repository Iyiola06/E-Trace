import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHmac, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import type { Role } from '@/lib/data/types';
import { getEnv } from './env';
import { query, withTransaction } from './db';
import { passwordProblem } from './passwordPolicy';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export const SESSION_COOKIE = 'etrace_session';

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export const ALL_ROLES: Role[] = [
  'Super Administrator',
  'Evidence Collector',
  'Verification Analyst',
  'Independent Auditor',
  'Public User',
];

/* ----------------------------- password hashing ----------------------------- */

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltHex, keyHex] = stored.split('$');
  if (scheme !== 'scrypt' || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/* ------------------------------ signed sessions ------------------------------ */

function sign(payload: string): string {
  return createHmac('sha256', getEnv().sessionSecret).update(payload).digest('base64url');
}

export function createSessionToken(userId: string): string {
  const exp = Math.floor(Date.now() / 1000) + getEnv().sessionTtlSeconds;
  const payload = `${userId}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function readSessionToken(token: string | undefined): string | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [userId, expStr, sig] = parts;
  const expected = sign(`${userId}.${expStr}`);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  if (Number(expStr) < Math.floor(Date.now() / 1000)) return null;
  return userId;
}

export async function setSessionCookie(userId: string): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, createSessionToken(userId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: getEnv().secureCookies,
    path: '/',
    maxAge: getEnv().sessionTtlSeconds,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

/** Resolve the current user from the cookie; role comes from the DB, never from the client. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const userId = readSessionToken(jar.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  const rows = await query<{ id: string; email: string; name: string; role: Role; active: boolean }>(
    'SELECT id, email, name, role, active FROM users WHERE id = $1',
    [userId]
  );
  const row = rows[0];
  if (!row || !row.active) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

/* ------------------------------ user management ----------------------------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCredentials(email: string, password: string): string | null {
  if (!EMAIL_RE.test(email)) return 'Enter a valid email address.';
  return passwordProblem(password, email);
}

/** First account becomes Super Administrator; everyone after starts as Public User. */
export async function createUser(input: { email: string; name: string; password: string }): Promise<SessionUser> {
  const email = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);
  return withTransaction(async (client) => {
    await client.query('LOCK TABLE users IN EXCLUSIVE MODE');
    // If ETRACE_ADMIN_EMAIL is set, only that address may become the first administrator, and it still
    // can after strangers have registered (bots find fresh public URLs fast), as long as no Super
    // Administrator exists yet. Without it, the very first account becomes the administrator.
    const bootstrap = process.env.ETRACE_ADMIN_EMAIL?.trim().toLowerCase();
    let firstAdmin: boolean;
    if (bootstrap) {
      firstAdmin =
        bootstrap === email &&
        (await client.query("SELECT 1 FROM users WHERE role = 'Super Administrator' LIMIT 1")).rowCount === 0;
    } else {
      firstAdmin = (await client.query('SELECT COUNT(*)::int AS n FROM users')).rows[0].n === 0;
    }
    const role: Role = firstAdmin ? 'Super Administrator' : 'Public User';
    const id = randomUUID();
    await client.query(
      'INSERT INTO users (id, email, name, role, password_hash) VALUES ($1,$2,$3,$4,$5)',
      [id, email, input.name.trim() || email, role, passwordHash]
    );
    return { id, email, name: input.name.trim() || email, role };
  });
}

export async function authenticate(email: string, password: string): Promise<SessionUser | null> {
  const rows = await query<{ id: string; email: string; name: string; role: Role; password_hash: string; active: boolean }>(
    'SELECT id, email, name, role, password_hash, active FROM users WHERE email = $1',
    [email.trim().toLowerCase()]
  );
  const row = rows[0];
  // Always run a hash to keep timing similar for unknown emails.
  const ok = await verifyPassword(password, row?.password_hash ?? 'scrypt$00$00');
  if (!row || !row.active || !ok) return null;
  return { id: row.id, email: row.email, name: row.name, role: row.role };
}

/* -------------------------------- rate limiting ------------------------------ */

const buckets = new Map<string, { count: number; resetAt: number }>();

function memoryLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.resetAt < now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  b.count += 1;
  return b.count <= limit;
}

/**
 * Fixed-window limiter shared by every instance through Postgres (atomic upsert).
 * Falls back to per-instance memory if the database call fails, so a DB blip never locks users out.
 * Returns true when the call is allowed.
 */
export async function rateLimit(key: string, limit: number, windowMs: number): Promise<boolean> {
  try {
    const rows = await query<{ count: number }>(
      `INSERT INTO rate_limits (key, count, reset_at)
       VALUES ($1, 1, now() + ($2 || ' milliseconds')::interval)
       ON CONFLICT (key) DO UPDATE SET
         count    = CASE WHEN rate_limits.reset_at < now() THEN 1 ELSE rate_limits.count + 1 END,
         reset_at = CASE WHEN rate_limits.reset_at < now() THEN now() + ($2 || ' milliseconds')::interval ELSE rate_limits.reset_at END
       RETURNING count`,
      [key, String(windowMs)]
    );
    return rows[0].count <= limit;
  } catch {
    return memoryLimit(key, limit, windowMs);
  }
}
