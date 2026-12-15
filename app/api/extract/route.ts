import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { DocumentExtractionSchema } from '@/lib/data/extractionSchema';
import { extractFigures, ExtractionError } from '@/lib/server/extraction';
import { log } from '@/lib/server/log';
import { getSessionUser, rateLimit } from '@/lib/server/auth';
import { ROLE_PERMISSION_SPECS } from '@/lib/auth/permissions';

export const runtime = 'nodejs';

const MAX_BASE64_CHARS = 14 * 1024 * 1024; // ~10 MB binary
const ALLOWED_MIME = /^(image\/(png|jpeg|webp)|application\/pdf)$/;

const RequestBodySchema = z.object({
  mimeType: z.string().regex(ALLOWED_MIME, 'Unsupported file type'),
  base64Data: z.string().min(1).max(MAX_BASE64_CHARS),
  documentCode: z.string().optional(),
  locationLabel: z.string().optional(),
});

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: 'Sign in required.', upstreamUnavailable: false }, { status: 401 });
  }
  if (!ROLE_PERMISSION_SPECS[user.role].actions.review_extraction && !ROLE_PERMISSION_SPECS[user.role].actions.upload_evidence) {
    return NextResponse.json({ error: `${user.role} may not run extraction.`, upstreamUnavailable: false }, { status: 403 });
  }
  // AI calls cost money: cap per user.
  if (!(await rateLimit(`extract:${user.id}`, 20, 60 * 1000))) {
    return NextResponse.json({ error: 'Too many extraction requests. Wait a minute.', upstreamUnavailable: false }, { status: 429 });
  }
  const declared = Number(req.headers.get('content-length') ?? 0);
  if (declared > MAX_BASE64_CHARS + 4096) {
    return NextResponse.json({ error: 'File too large for extraction (max ~10 MB).', upstreamUnavailable: false }, { status: 413 });
  }

  try {
    const rawBody = await req.json();
    const parsedReq = RequestBodySchema.safeParse(rawBody);
    if (!parsedReq.success) {
      return NextResponse.json(
        {
          error: 'Invalid extraction payload.',
          details: parsedReq.error.flatten(),
          upstreamUnavailable: false,
        },
        { status: 400 }
      );
    }

    const { mimeType, base64Data } = parsedReq.data;
    const started = Date.now();
    const result = await extractFigures(mimeType, base64Data);
    const jsonText = result.text;

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(jsonText);
    } catch {
      return NextResponse.json(
        {
          error: 'Model output could not be parsed as JSON.',
          code: 'INVALID_JSON',
          upstreamUnavailable: true,
        },
        { status: 502 }
      );
    }

    const validated = DocumentExtractionSchema.safeParse(parsedJson);
    if (!validated.success) {
      return NextResponse.json(
        {
          error: 'Model output failed Zod schema validation.',
          details: validated.error.flatten(),
          code: 'ZOD_VALIDATION_FAILED',
          upstreamUnavailable: true,
        },
        { status: 502 }
      );
    }

    log('info', 'extract.ok', { provider: result.provider, ms: Date.now() - started, rows: validated.data.candidates.length });
    return NextResponse.json({
      mode: 'ai_vision',
      provider: result.provider,
      model: result.modelLabel,
      extraction: validated.data,
    });
  } catch (err) {
    if (err instanceof ExtractionError) {
      log('warn', 'extract.failed', { code: err.code, status: err.status });
      return NextResponse.json(
        { error: err.message, code: err.code, upstreamUnavailable: true },
        { status: err.status }
      );
    }
    log('error', 'extract.error', { message: err instanceof Error ? err.message : String(err) });
    return NextResponse.json(
      { error: 'AI extraction failed unexpectedly.', code: 'UPSTREAM_ERROR', upstreamUnavailable: true },
      { status: 502 }
    );
  }
}
