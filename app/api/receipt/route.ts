import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/server/db';
import { rateLimit } from '@/lib/server/auth';
import { clientIp } from '@/lib/server/net';
import { parseReceiptCode } from '@/lib/data/privacy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * PUBLIC, no sign-in. Lets a reporter confirm their evidence was received and see a coarse status.
 * Reveals only: found/not found, the date received, and a plain status. Never names, places or files.
 */
export async function GET(req: NextRequest) {
  const ip = clientIp(req.headers);
  if (!(await rateLimit(`receipt:${ip}`, 20, 60 * 1000))) {
    return NextResponse.json({ error: 'Too many lookups. Wait a minute.' }, { status: 429 });
  }
  const prefix = parseReceiptCode(req.nextUrl.searchParams.get('code') ?? '');
  if (!prefix) return NextResponse.json({ error: 'That code is not valid.' }, { status: 400 });

  const rows = await query<{ uploaded_at: string | null; status: string | null }>(
    `SELECT d->>'uploadedAt' AS uploaded_at, d->>'status' AS status
       FROM ledger, jsonb_array_elements(doc->'documents') d
      WHERE d->>'sha256Hash' LIKE $1 || '%'
      LIMIT 2`,
    [prefix]
  );
  // Ambiguous or missing: treat both as "not found" so codes cannot be probed for collisions.
  if (rows.length !== 1) return NextResponse.json({ found: false }, { headers: { 'Cache-Control': 'no-store' } });
  const s = rows[0].status ?? 'pending';
  const stage =
    s === 'verified' ? 'verified' : s === 'duplicate' ? 'duplicate' : s === 'pending' ? 'received' : 'under_review';
  return NextResponse.json(
    { found: true, receivedOn: (rows[0].uploaded_at ?? '').slice(0, 10), stage },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
