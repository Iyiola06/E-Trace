import { NextRequest, NextResponse } from 'next/server';
import { getEnv } from '@/lib/server/env';

/** Edge-safe signed-cookie check. Authorisation (roles) is always re-checked server-side in the API. */
async function hasValidSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [userId, expStr, sig] = parts;
  if (Number(expStr) < Math.floor(Date.now() / 1000)) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(getEnv().sessionSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${userId}.${expStr}`));
  const expected = btoa(String.fromCharCode(...new Uint8Array(mac)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return expected === sig;
}

/** Blocks cross-site state-changing API calls (CSRF defence in depth on top of SameSite cookies). */
function crossSiteWrite(req: NextRequest): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return false;
  const origin = req.headers.get('origin');
  if (!origin) return false; // non-browser clients (curl, server-to-server) carry no Origin
  try {
    const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? req.nextUrl.host;
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/api/') && crossSiteWrite(req)) {
    return NextResponse.json({ error: 'Cross-site request blocked.' }, { status: 403 });
  }
  if (pathname.startsWith('/api/auth/')) return NextResponse.next();
  const ok = await hasValidSession(req.cookies.get('etrace_session')?.value);
  if (ok) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  url.search = `?next=${encodeURIComponent(pathname)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Protect the workspace; leave landing page, login, auth endpoints, and static assets public.
  matcher: [
    '/capture/:path*',
    '/overview/:path*',
    '/elections/:path*',
    '/polling-units/:path*',
    '/evidence-vault/:path*',
    '/verification-queue/:path*',
    '/result-history/:path*',
    '/discrepancies/:path*',
    '/investigations/:path*',
    '/reports/:path*',
    '/audit-log/:path*',
    '/academy/:path*',
    '/governance/:path*',
    '/settings/:path*',
    '/api/ledger/:path*',
    '/api/blobs/:path*',
    '/api/users/:path*',
    '/api/extract/:path*',
    '/api/auth/:path*',
  ],
};
