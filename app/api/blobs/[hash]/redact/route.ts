import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/server/auth';
import { withTransaction } from '@/lib/server/db';
import { log } from '@/lib/server/log';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HASH_RE = /^[a-f0-9]{64}$/;
const Body = z.object({ reason: z.string().trim().min(5).max(500) });

/**
 * Super Administrator only. Permanently blanks the file's bytes (for example when it exposes a
 * reporter's identity). The SHA-256, metadata and audit history are kept so the chain stays intact;
 * the file itself can no longer be read or recovered from this database.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ hash: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (user.role !== 'Super Administrator') {
    return NextResponse.json({ error: 'Only a Super Administrator may redact evidence.' }, { status: 403 });
  }
  const { hash } = await ctx.params;
  if (!HASH_RE.test(hash)) return NextResponse.json({ error: 'Invalid hash.' }, { status: 400 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'A reason of at least 5 characters is required.' }, { status: 400 });

  const result = await withTransaction(async (client) => {
    await client.query("SELECT set_config('etrace.redact', 'on', true)");
    const r = await client.query(
      `UPDATE evidence_blobs
          SET bytes = ''::bytea, redacted_at = now(), redaction_reason = $2
        WHERE sha256 = $1 AND redacted_at IS NULL`,
      [hash, parsed.data.reason]
    );
    return r.rowCount ?? 0;
  });
  if (result === 0) return NextResponse.json({ error: 'Not found or already redacted.' }, { status: 404 });
  log('warn', 'evidence.redacted', { userId: user.id, sha256: hash });
  return NextResponse.json({ redacted: true });
}
