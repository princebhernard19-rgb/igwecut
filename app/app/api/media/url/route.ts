import { z } from 'zod';
import { json, ownsKey, rateLimited, requireUser, tooMany, unauthorized } from '@/lib/server/guard';
import { deleteObject, presignGet } from '@/lib/server/r2';

export const runtime = 'nodejs';
const Body = z.object({ key: z.string().min(3).max(400) });

/** POST (not GET) so the file path never ends up in a URL or a log line. */
export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  if (rateLimited(user.id, 'download-url', 300)) return tooMany();
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !ownsKey(user.id, parsed.data.key)) return json({ error: 'File not found.' }, 404);
  try {
    return json({ url: await presignGet(parsed.data.key) });
  } catch {
    return json({ error: 'File storage is not available right now.' }, 503);
  }
}

export async function DELETE(request: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !ownsKey(user.id, parsed.data.key)) return json({ error: 'File not found.' }, 404);
  try {
    await deleteObject(parsed.data.key);
    return json({ ok: true });
  } catch {
    return json({ error: 'File storage is not available right now.' }, 503);
  }
}
