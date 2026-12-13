import type { Clip, Project, Ratio, TextItem } from './types';

export const IMAGE_DEFAULT_MS = 5000;
export const MIN_LEN_MS = 200;

export const clipLen = (c: Clip) => (c.outMs - c.inMs) / c.speed;
export const clipEnd = (c: Clip) => c.startMs + clipLen(c);
export const textEnd = (t: TextItem) => t.startMs + t.durationMs;

export function projectDuration(p: Project): number {
  let d = 0;
  for (const c of p.clips) d = Math.max(d, clipEnd(c));
  for (const t of p.texts) d = Math.max(d, textEnd(t));
  return d;
}

const RATIO: Record<Ratio, [number, number]> = { '9:16': [9, 16], '16:9': [16, 9], '1:1': [1, 1], '4:5': [4, 5] };

/** Canvas size for a ratio, where `short` is the length of the shorter side. Always even numbers. */
export function canvasSize(ratio: Ratio, short: number): { width: number; height: number } {
  const [w, h] = RATIO[ratio];
  const even = (n: number) => Math.round(n / 2) * 2;
  if (w <= h) return { width: even(short), height: even((short * h) / w) };
  return { width: even((short * w) / h), height: even(short) };
}

export function formatTime(ms: number): string {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  const t = Math.floor((total * 10) % 10);
  return `${m}:${String(s).padStart(2, '0')}.${t}`;
}

export const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2));
