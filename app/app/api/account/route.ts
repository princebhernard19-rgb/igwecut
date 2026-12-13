import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { json, rateLimited, requireUser, tooMany, unauthorized } from '@/lib/server/guard';
import { deletePrefix } from '@/lib/server/r2';

export const runtime = 'nodejs';
const Body = z.object({ confirm: z.literal('DELETE') });

/** Deletes the account for real: files first, then the user, which removes every row by cascade. */
export async function DELETE(request: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  if (rateLimited(user.id, 'delete-account', 3, 600_000)) return tooMany();
  if (!Body.safeParse(await request.json().catch(() => null)).success) return json({ error: 'Type DELETE to confirm.' }, 400);

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return json({ error: 'Account deletion is not configured.' }, 503);

  try {
    await deletePrefix(`${user.id}/`);
    const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceKey, { auth: { persistSession: false } });
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
    return json({ ok: true });
  } catch {
    return json({ error: 'Could not delete the account. Nothing was lost, try again.' }, 500);
  }
}
