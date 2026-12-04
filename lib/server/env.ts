/** Centralised, validated server environment. Fails fast in production if misconfigured. */
const isProd = process.env.NODE_ENV === 'production';

export function getEnv() {
  const databaseUrl = process.env.DATABASE_URL;
  const sessionSecret = process.env.SESSION_SECRET;

  if (isProd && process.env.NEXT_PHASE !== 'phase-production-build') {
    const missing: string[] = [];
    if (!databaseUrl) missing.push('DATABASE_URL');
    if (!sessionSecret || sessionSecret.length < 32) missing.push('SESSION_SECRET (>= 32 chars)');
    if (missing.length) {
      throw new Error(`E-TRACE misconfigured. Missing/invalid env: ${missing.join(', ')}`);
    }
  }

  return {
    databaseUrl: databaseUrl ?? 'postgres://etrace:etrace_dev@localhost:5432/etrace',
    // Dev-only fallback. Never used in production because of the check above.
    sessionSecret: sessionSecret ?? 'dev-only-insecure-session-secret-change-me-please',
    isProd,
    sessionTtlSeconds: 60 * 60 * 12,
    maxBlobBytes: 25 * 1024 * 1024,
    maxLedgerBytes: 40 * 1024 * 1024,
    // Set to 'true' only if you terminate TLS in front of the app and want Secure cookies in non-prod.
    secureCookies: isProd || process.env.SECURE_COOKIES === 'true',
    pgSsl: process.env.PGSSL === 'true',
  };
}
