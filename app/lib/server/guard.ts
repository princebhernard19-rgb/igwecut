import { NextResponse } from 'next/server';
import { serverSupabase } from '@/lib/supabase/server';

const hits = new Map<string, number[]>();

/**
 * Simple per-user rate limit, kept in memory. Fine for one person on one server.
 * On a serverless host each instance counts separately, so move to a shared store before opening this to the public.
 */
export function rateLimited(userId: string, bucket: string, max: number, windowMs = 60_000): boolean {
  const k = `${bucket}:${userId}`;
  const now = Date.now();
  const recent = (hits.get(k) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(k, recent);
    return true;
  }
  recent.push(now);
  hits.set(k, recent);
  return false;
}

export async function requireUser() {
  const supabase = await serverSupabase();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export const unauthorized = () => json({ error: 'Please sign in again.' }, 401);
export const tooMany = () => json({ error: 'Too many requests. Wait a minute and try again.' }, 429);

/** A storage key is only valid if it sits inside the caller's own folder and has no path tricks. */
export function ownsKey(userId: string, key: string): boolean {
  return key.startsWith(`${userId}/`) && !key.includes('..') && !key.includes('//') && key.length < 400;
}
