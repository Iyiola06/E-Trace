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

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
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
  ],
};
