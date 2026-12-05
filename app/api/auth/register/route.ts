import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createUser, rateLimit, setSessionCookie, validateCredentials } from '@/lib/server/auth';

export const runtime = 'nodejs';

const Body = z.object({ email: z.string(), name: z.string().max(120).default(''), password: z.string().max(200) });

export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';
  if (!(await rateLimit(`register:${ip}`, 10, 60 * 60 * 1000))) {
    return NextResponse.json({ error: 'Too many attempts. Try again later.' }, { status: 429 });
  }
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const problem = validateCredentials(parsed.data.email, parsed.data.password);
  if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  try {
    const user = await createUser(parsed.data);
    await setSessionCookie(user.id);
    return NextResponse.json({ user });
  } catch (err) {
    if ((err as { code?: string }).code === '23505') {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 409 });
    }
    throw err;
  }
}
