import type { Asset, AssetKind } from './types';
import { IMAGE_DEFAULT_MS, uid } from './timeline';

export const ACCEPT = 'video/*,audio/*,image/*';
export const MAX_BYTES = 1024 * 1024 * 1024; // 1 GB, plenty for a browser editor

export function kindOf(file: File): AssetKind | null {
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('audio/')) return 'audio';
  if (file.type.startsWith('image/')) return 'image';
  return null;
}

function loadMeta(url: string, kind: AssetKind): Promise<{ durationMs: number; width: number; height: number; thumb?: string }> {
  return new Promise((resolve, reject) => {
    if (kind === 'image') {
      const img = new Image();
      img.onload = () => resolve({ durationMs: IMAGE_DEFAULT_MS, width: img.naturalWidth, height: img.naturalHeight, thumb: makeThumb(img, img.naturalWidth, img.naturalHeight) });
      img.onerror = () => reject(new Error('This image could not be read.'));
      img.src = url;
      return;
    }
    const el = document.createElement(kind === 'video' ? 'video' : 'audio') as HTMLVideoElement;
    el.preload = 'auto';
    el.muted = true;
    const fail = () => reject(new Error('This file could not be read. Try an MP4, WebM or MP3.'));
    el.onerror = fail;
    el.onloadedmetadata = () => {
      const durationMs = Math.round(el.duration * 1000);
      if (!Number.isFinite(el.duration)) return fail();
      if (kind === 'audio') return resolve({ durationMs, width: 0, height: 0 });
      el.currentTime = Math.min(0.1, el.duration / 2);
      el.onseeked = () => resolve({ durationMs, width: el.videoWidth, height: el.videoHeight, thumb: makeThumb(el, el.videoWidth, el.videoHeight) });
    };
    el.src = url;
  });
}

function makeThumb(src: CanvasImageSource, w: number, h: number): string | undefined {
  try {
    const c = document.createElement('canvas');
    const scale = 160 / Math.max(w, h);
    c.width = Math.max(1, Math.round(w * scale));
    c.height = Math.max(1, Math.round(h * scale));
    c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.6);
  } catch {
    return undefined;
  }
}

export async function describeFile(file: File): Promise<Asset> {
  const kind = kindOf(file);
  if (!kind) throw new Error(`"${file.name}" is not a video, audio or image file.`);
  if (file.size > MAX_BYTES) throw new Error(`"${file.name}" is larger than 1 GB.`);
  const url = URL.createObjectURL(file);
  try {
    const meta = await loadMeta(url, kind);
    return { id: uid(), name: file.name, kind, mime: file.type, size: file.size, ...meta };
  } finally {
    URL.revokeObjectURL(url);
  }
}
