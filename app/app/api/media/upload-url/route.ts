import { z } from 'zod';
import { json, rateLimited, requireUser, tooMany, unauthorized } from '@/lib/server/guard';
import { presignPut } from '@/lib/server/r2';

export const runtime = 'nodejs';

const MAX_BYTES = 1024 * 1024 * 1024;
const Body = z.object({
  assetId: z.string().uuid(),
  fileName: z.string().min(1).max(200),
  mime: z.string().regex(/^(video|audio|image)\/[\w.+-]+$/),
  size: z.number().int().min(1).max(MAX_BYTES),
});

export async function POST(request: Request) {
  const user = await requireUser();
  if (!user) return unauthorized();
  if (rateLimited(user.id, 'upload-url', 60)) return tooMany();

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'That file type or size is not allowed.' }, 400);
  const { assetId, fileName, mime } = parsed.data;

  const safeName = fileName.replace(/[^\p{L}\p{N} ._-]/gu, '_').replace(/\.{2,}/g, '.');
  const key = `${user.id}/${assetId}/${safeName}`;
  try {
    return json({ key, url: await presignPut(key, mime) });
  } catch {
    return json({ error: 'File storage is not available right now.' }, 503);
  }
}
