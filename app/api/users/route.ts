import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ALL_ROLES, getSessionUser } from '@/lib/server/auth';
import { query } from '@/lib/server/db';
import type { Role } from '@/lib/data/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (me.role !== 'Super Administrator') return NextResponse.json({ error: 'Administrator only.' }, { status: 403 });
  const rows = await query('SELECT id, email, name, role, active, created_at FROM users ORDER BY created_at');
  return NextResponse.json({ users: rows });
}

const Patch = z.object({
  id: z.string(),
  role: z.enum(ALL_ROLES as [Role, ...Role[]]).optional(),
  active: z.boolean().optional(),
});

export async function PATCH(req: NextRequest) {
  const me = await getSessionUser();
  if (!me) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 });
  if (me.role !== 'Super Administrator') return NextResponse.json({ error: 'Administrator only.' }, { status: 403 });
  const parsed = Patch.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const { id, role, active } = parsed.data;
  if (id === me.id && (role !== undefined && role !== me.role || active === false)) {
    return NextResponse.json({ error: 'You cannot demote or deactivate your own account.' }, { status: 400 });
  }
  await query(
    'UPDATE users SET role = COALESCE($2, role), active = COALESCE($3, active) WHERE id = $1',
    [id, role ?? null, active ?? null]
  );
  return NextResponse.json({ ok: true });
}
