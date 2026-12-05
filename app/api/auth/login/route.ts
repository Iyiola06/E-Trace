import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { clientIp } from '@/lib/server/net';
import { log } from '@/lib/server/log';
import { authenticate, rateLimit, setSessionCookie } from '@/lib/server/auth';

export const runtime = 'nodejs';

const Body = z.object({ email: z.string().max(200), password: z.string().max(200) });

export async function POST(req: NextRequest) {
  const ip = clientIp(req.headers);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const key = `login:${ip}:${parsed.data.email.toLowerCase()}`;
  if (!(await rateLimit(key, 8, 15 * 60 * 1000))) {
    log('warn', 'auth.rate_limited', { ip });
    return NextResponse.json({ error: 'Too many attempts. Wait a few minutes.' }, { status: 429 });
  }
  // Per-account ceiling across all addresses, so rotating IPs cannot brute-force one account.
  if (!(await rateLimit(`login-acct:${parsed.data.email.toLowerCase()}`, 30, 60 * 60 * 1000))) {
    log('warn', 'auth.account_rate_limited', {});
    return NextResponse.json({ error: 'Too many attempts. Wait a few minutes.' }, { status: 429 });
  }
  const user = await authenticate(parsed.data.email, parsed.data.password);
  if (!user) {
    log('warn', 'auth.login_failed', { ip });
    return NextResponse.json({ error: 'Incorrect email or password.' }, { status: 401 });
  }
  log('info', 'auth.login', { userId: user.id });
  await setSessionCookie(user.id);
  return NextResponse.json({ user });
}
