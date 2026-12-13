/**
 * Auto background removal (person cutout) with MediaPipe Selfie Segmentation,
 * loaded from a public CDN on first use. No API key, no server: the model runs
 * in the visitor's browser, like the captions and speech models in ai.ts.
 *
 * It is a person segmenter, so it works best when a person is clearly in frame.
 * If the CDN is blocked or offline, status becomes 'unavailable' and clips draw
 * normally with their background still on — nothing breaks.
 */

export type BgStatus = 'idle' | 'loading' | 'ready' | 'unavailable';

const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/selfie_segmentation';

interface Segmenter {
  setOptions: (o: { modelSelection: number }) => void;
  onResults: (cb: (r: { segmentationMask: CanvasImageSource }) => void) => void;
  send: (input: { image: CanvasImageSource }) => Promise<void>;
}

let status: BgStatus = 'idle';
const listeners = new Set<() => void>();
function setStatus(next: BgStatus) {
  if (status === next) return;
  status = next;
  listeners.forEach((fn) => fn());
}
export const bgRemoveStatus = () => status;
export function subscribeBgRemove(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let segmenterPromise: Promise<Segmenter | null> | null = null;
let pending: { resolve: (mask: CanvasImageSource | null) => void } | null = null;

function loadSegmenter(): Promise<Segmenter | null> {
  if (segmenterPromise) return segmenterPromise;
  setStatus('loading');
  segmenterPromise = new Promise<Segmenter | null>((resolve) => {
    const w = window as unknown as { SelfieSegmentation?: new (o: { locateFile: (f: string) => string }) => Segmenter };
    const start = () => {
      try {
        if (!w.SelfieSegmentation) throw new Error('segmenter missing');
        const seg = new w.SelfieSegmentation({ locateFile: (f) => `${CDN}/${f}` });
        seg.setOptions({ modelSelection: 1 }); // landscape model, steadier edges
        seg.onResults((r) => {
          setStatus('ready');
          pending?.resolve(r.segmentationMask);
          pending = null;
        });
        resolve(seg);
      } catch {
        setStatus('unavailable');
        resolve(null);
      }
    };
    if (w.SelfieSegmentation) return start();
    const script = document.createElement('script');
    script.src = `${CDN}/selfie_segmentation.js`;
    script.async = true;
    script.onload = start;
    script.onerror = () => {
      setStatus('unavailable');
      resolve(null);
    };
    document.head.appendChild(script);
  });
  return segmenterPromise;
}

/** One segmentation at a time; returns the person mask, or null if unavailable/busy. */
export async function personMask(image: CanvasImageSource): Promise<CanvasImageSource | null> {
  if (pending) return null;
  const seg = await loadSegmenter();
  if (!seg || pending) return null;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (pending?.resolve === wrapped) pending = null;
      resolve(null);
    }, 4000);
    const wrapped = (mask: CanvasImageSource | null) => {
      clearTimeout(timer);
      resolve(mask);
    };
    pending = { resolve: wrapped };
    seg.send({ image }).catch(() => {
      if (pending?.resolve === wrapped) pending = null;
      setStatus('unavailable');
      wrapped(null);
    });
  });
}
