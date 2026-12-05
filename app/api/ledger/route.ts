import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/server/auth';
import { readLedger, writeLedger } from '@/lib/server/ledgerStore';
import { log } from '@/lib/server/log';
import { getEnv } from '@/lib/server/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { version, snapshot } = await readLedger(user.id);
  return NextResponse.json({ version, snapshot, user }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });

  const len = Number(req.headers.get('content-length') ?? 0);
  if (len > getEnv().maxLedgerBytes) {
    return NextResponse.json({ error: 'Ledger payload too large.' }, { status: 413 });
  }
  const body = await req.json().catch(() => null);
  if (!body || typeof body.baseVersion !== 'number' || !body.snapshot || !Array.isArray(body.snapshot.auditLogs)) {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }
  const result = await writeLedger({
    userId: user.id,
    role: user.role,
    baseVersion: body.baseVersion,
    snapshot: body.snapshot,
  });
  if (!result.ok) {
    log('warn', 'ledger.write_rejected', { userId: user.id, role: user.role, status: result.status, reason: result.error });
    return NextResponse.json({ error: result.error, currentVersion: result.currentVersion }, { status: result.status });
  }
  return NextResponse.json({ version: result.version });
}
