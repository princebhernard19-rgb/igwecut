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

type Meta = { durationMs: number; width: number; height: number; thumb?: string };

// iOS Safari (especially with HEVC .mov clips from the camera) can stall
// forever waiting for `seeked`, and occasionally even for `loadedmetadata`.
// Every wait below is bounded so an upload can never hang: worst case the
// clip is added without a thumbnail, or with a clear error.
const META_TIMEOUT_MS = 15000; // overall cap for metadata + thumbnail
const THUMB_TIMEOUT_MS = 3000; // cap for the thumbnail seek alone

function loadMeta(url: string, kind: AssetKind): Promise<Meta> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const cleanup = () => {
      timers.forEach(clearTimeout);
      timers.length = 0;
    };
    const settle = (fn: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      fn();
    };
    const done = (meta: Meta) => settle(() => resolve(meta));
    const fail = (message: string) => settle(() => reject(new Error(message)));

    if (kind === 'image') {
      const img = new Image();
      timers.push(setTimeout(() => fail('This image took too long to read. Try another file.'), META_TIMEOUT_MS));
      img.onload = () => done({ durationMs: IMAGE_DEFAULT_MS, width: img.naturalWidth, height: img.naturalHeight, thumb: makeThumb(img, img.naturalWidth, img.naturalHeight) });
      img.onerror = () => fail('This image could not be read.');
      img.src = url;
      return;
    }

    const el = document.createElement(kind === 'video' ? 'video' : 'audio') as HTMLVideoElement;
    el.preload = 'auto';
    el.muted = true;
    el.playsInline = true;
    el.setAttribute('playsinline', '');
    el.setAttribute('muted', '');

    let metaSeen = false;
    const readError = 'This file could not be read. Try an MP4, WebM or MP3.';

    // Overall deadline. If metadata already arrived but the thumbnail seek
    // is stuck, resolve with what we have; if nothing arrived, fail clearly
    // instead of spinning forever.
    timers.push(setTimeout(() => {
      if (metaSeen && Number.isFinite(el.duration) && el.duration > 0) {
        done({ durationMs: Math.round(el.duration * 1000), width: el.videoWidth || 0, height: el.videoHeight || 0 });
      } else {
        fail('This file took too long to read. If it is an iPhone HEVC video, try exporting or sharing it as MP4, then upload again.');
      }
    }, META_TIMEOUT_MS));

    el.onerror = () => fail(readError);

    const onMeta = () => {
      if (metaSeen || settled) return;
      if (!Number.isFinite(el.duration) || el.duration <= 0) {
        // Some browsers report Infinity until enough data loads; wait for
        // loadeddata/durationchange, the overall timeout still applies.
        return;
      }
      metaSeen = true;
      const durationMs = Math.round(el.duration * 1000);
      const width = el.videoWidth || 0;
      const height = el.videoHeight || 0;
      if (kind === 'audio') return done({ durationMs, width: 0, height: 0 });

      const finish = (withThumb: boolean) =>
        done({ durationMs, width, height, thumb: withThumb ? makeThumb(el, width, height) : undefined });

      // A frame may already be drawable without seeking (loadeddata).
      let thumbTimer: ReturnType<typeof setTimeout> | undefined;
      const finishOnce = (withThumb: boolean) => {
        if (thumbTimer) clearTimeout(thumbTimer);
        finish(withThumb);
      };
      el.onseeked = () => finishOnce(true);
      el.onloadeddata = () => {
        // If seeking stalls, loadeddata still gives us a first frame.
        if (el.readyState >= 2 && width > 0) finishOnce(true);
      };
      // Never wait on the seek forever: add the clip without a thumbnail.
      thumbTimer = setTimeout(() => finishOnce(false), THUMB_TIMEOUT_MS);
      timers.push(thumbTimer);
      try {
        el.currentTime = Math.min(0.1, el.duration / 2);
      } catch {
        finishOnce(false);
      }
    };

    el.onloadedmetadata = onMeta;
    el.onloadeddata = onMeta;
    el.ondurationchange = onMeta;
    el.src = url;
    // Kick loading explicitly; some mobile browsers defer blob media.
    try { el.load(); } catch { /* src assignment already starts loading */ }
  });
}

function makeThumb(src: CanvasImageSource, w: number, h: number): string | undefined {
  if (!w || !h) return undefined;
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
