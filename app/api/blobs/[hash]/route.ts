import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { getSessionUser } from '@/lib/server/auth';
import { query } from '@/lib/server/db';
import { getEnv } from '@/lib/server/env';
import { ROLE_PERMISSION_SPECS } from '@/lib/auth/permissions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HASH_RE = /^[a-f0-9]{64}$/;
const ALLOWED_MIME = /^(image\/(png|jpeg|webp|gif|svg\+xml)|application\/pdf)$/;

export async function GET(_req: NextRequest, ctx: { params: Promise<{ hash: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  const { hash } = await ctx.params;
  if (!HASH_RE.test(hash)) return NextResponse.json({ error: 'Invalid hash.' }, { status: 400 });
  const rows = await query<{ mime_type: string; bytes: Buffer }>(
    'SELECT mime_type, bytes FROM evidence_blobs WHERE sha256 = $1',
    [hash]
  );
  if (!rows[0]) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  return new NextResponse(new Uint8Array(rows[0].bytes), {
    headers: {
      'Content-Type': rows[0].mime_type,
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    },
  });
}

/** Write-once upload. The server recomputes SHA-256; the client-supplied path hash must match. */
export async function PUT(req: NextRequest, ctx: { params: Promise<{ hash: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (!ROLE_PERMISSION_SPECS[user.role].actions.upload_evidence) {
    return NextResponse.json({ error: `${user.role} may not upload evidence.` }, { status: 403 });
  }
  const { hash } = await ctx.params;
  if (!HASH_RE.test(hash)) return NextResponse.json({ error: 'Invalid hash.' }, { status: 400 });

  const mime = (req.headers.get('content-type') ?? '').split(';')[0].trim();
  if (!ALLOWED_MIME.test(mime)) {
    return NextResponse.json({ error: 'Unsupported file type.' }, { status: 415 });
  }
  const buf = Buffer.from(await req.arrayBuffer());
  if (buf.length === 0 || buf.length > getEnv().maxBlobBytes) {
    return NextResponse.json({ error: 'File is empty or too large.' }, { status: 413 });
  }
  const actual = createHash('sha256').update(buf).digest('hex');
  if (actual !== hash) {
    return NextResponse.json({ error: 'SHA-256 mismatch: file does not match its claimed fingerprint.', actual }, { status: 422 });
  }
  const inserted = await query(
    `INSERT INTO evidence_blobs (sha256, mime_type, byte_length, bytes, uploaded_by)
     VALUES ($1,$2,$3,$4,$5) ON CONFLICT (sha256) DO NOTHING RETURNING sha256`,
    [hash, mime, buf.length, buf, user.id]
  );
  return NextResponse.json({ sha256: hash, stored: inserted.length === 1, duplicate: inserted.length === 0 }, { status: inserted.length ? 201 : 200 });
}
