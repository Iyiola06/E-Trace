import { NextResponse } from 'next/server';
import { query } from '@/lib/server/db';
import { log, errorFields } from '@/lib/server/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Liveness/readiness probe for load balancers and uptime monitors. Public, reveals nothing sensitive. */
export async function GET() {
  try {
    await query('SELECT 1');
    return NextResponse.json({ status: 'ok' });
  } catch (err) {
    log('error', 'health.db_unreachable', errorFields(err));
    return NextResponse.json({ status: 'degraded' }, { status: 503 });
  }
}
