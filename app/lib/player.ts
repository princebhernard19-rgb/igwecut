import type { Asset, Clip, FilterKey, Project, TextItem } from './types';
import { canvasSize, clipEnd, clipLen, projectDuration, textEnd } from './timeline';
import { personMask } from './bgremove';

type MediaEl = HTMLVideoElement | HTMLAudioElement;

/**
 * One playback engine for both the preview and the export. A single function, draw(),
 * decides what is visible at time t, so what you see is what you export.
 */
export const FILTERS: Record<FilterKey, string> = {
  none: 'none',
  mono: 'grayscale(1) contrast(1.1)',
  warm: 'sepia(0.35) saturate(1.2) brightness(1.03)',
  cool: 'hue-rotate(185deg) saturate(0.9) brightness(1.02)',
  vivid: 'saturate(1.6) contrast(1.12)',
  faded: 'contrast(0.85) brightness(1.1) saturate(0.8)',
  soft: 'blur(1.5px) brightness(1.05)',
};

/** 0 to 1 multiplier from the clip's fade in and fade out lengths at timeline time t. */
export function fadeFactor(clip: Clip, t: number): number {
  const into = t - clip.startMs;
  const left = clipEnd(clip) - t;
  let f = 1;
  if (clip.fadeInMs && into < clip.fadeInMs) f = Math.min(f, Math.max(0, into / clip.fadeInMs));
  if (clip.fadeOutMs && left < clip.fadeOutMs) f = Math.min(f, Math.max(0, left / clip.fadeOutMs));
  return f;
}

export class Player {
  canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private project: Project | null = null;
  private assets: Record<string, Asset> = {};
  private urls = new Map<string, string>();
  private els = new Map<string, MediaEl | HTMLImageElement>();
  private routed = new Set<string>();
  private gains = new Map<string, GainNode>();
  private scratch = new Map<string, HTMLCanvasElement>(); // reused offscreen canvas per keyed/cutout clip
  private masks = new Map<string, CanvasImageSource>(); // latest person mask per bgRemove clip
  private maskBusy = new Set<string>();
  private maskAt = new Map<string, number>();
  private actx: AudioContext | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;

  time = 0;
  playing = false;
  private last = 0;
  private raf = 0;
  private exporting = false;
  onTime: (ms: number) => void = () => {};
  onState: (playing: boolean) => void = () => {};

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  // ---------- inputs ----------
  setAssetUrls(urls: Map<string, string>) {
    this.urls = urls;
    this.draw();
  }

  setProject(project: Project, assets: Record<string, Asset>) {
    this.project = project;
    this.assets = assets;
    const live = new Set(project.clips.map((c) => c.id));
    for (const [id, el] of this.els) {
      if (!live.has(id)) {
        if (el instanceof HTMLMediaElement) el.pause();
        this.els.delete(id);
        this.gains.get(id)?.disconnect();
        this.gains.delete(id);
        this.routed.delete(id);
        this.scratch.delete(id);
        this.masks.delete(id);
        this.maskAt.delete(id);
      }
    }
    if (!this.exporting) this.resize(540);
    this.sync();
    this.draw();
  }

  resize(short: number) {
    if (!this.project) return;
    const { width, height } = canvasSize(this.project.ratio, short);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
  }

  // ---------- transport ----------
  get duration() {
    return this.project ? projectDuration(this.project) : 0;
  }

  async play() {
    if (!this.project || this.duration === 0) return;
    this.ensureAudio();
    await this.actx?.resume();
    if (this.time >= this.duration - 20) this.time = 0;
    this.playing = true;
    this.last = performance.now();
    this.onState(true);
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.loop);
  }

  pause() {
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.onState(false);
    this.sync();
  }

  seek(ms: number) {
    this.time = Math.max(0, Math.min(ms, Math.max(this.duration, 0)));
    this.sync();
    this.draw();
    this.onTime(this.time);
  }

  private loop = (now: number) => {
    if (!this.playing) return;
    this.time += now - this.last;
    this.last = now;
    if (this.time >= this.duration) {
      this.time = this.duration;
      this.pause();
      this.draw();
      this.onTime(this.time);
      return;
    }
    this.sync();
    this.draw();
    this.onTime(this.time);
    this.raf = requestAnimationFrame(this.loop);
  };

  // ---------- media elements ----------
  private ensureEl(clip: Clip): MediaEl | HTMLImageElement | null {
    let el = this.els.get(clip.id);
    if (el) return el;
    const asset = this.assets[clip.assetId];
    const url = this.urls.get(clip.assetId);
    if (!asset || !url) return null;
    if (asset.kind === 'image') {
      const img = new Image();
      img.onload = () => this.draw();
      img.src = url;
      el = img;
    } else {
      const m = document.createElement(asset.kind === 'video' ? 'video' : 'audio') as MediaEl;
      m.preload = 'auto';
      m.src = url;
      (m as HTMLVideoElement).playsInline = true;
      m.addEventListener('seeked', () => this.draw());
      m.addEventListener('loadeddata', () => this.draw());
      el = m;
    }
    this.els.set(clip.id, el);
    return el;
  }

  private ensureAudio() {
    if (!this.actx) {
      this.actx = new AudioContext();
      this.streamDest = this.actx.createMediaStreamDestination();
    }
    if (!this.project) return;
    for (const clip of this.project.clips) {
      const el = this.ensureEl(clip);
      if (el instanceof HTMLMediaElement && !this.routed.has(clip.id)) {
        const src = this.actx.createMediaElementSource(el);
        const gain = this.actx.createGain();
        src.connect(gain);
        gain.connect(this.actx.destination);
        gain.connect(this.streamDest!);
        this.gains.set(clip.id, gain);
        this.routed.add(clip.id);
      }
    }
  }

  private sync() {
    if (!this.project) return;
    const t = this.time;
    for (const clip of this.project.clips) {
      const el = this.ensureEl(clip);
      if (!(el instanceof HTMLMediaElement)) continue;
      const active = t >= clip.startMs && t < clipEnd(clip);
      const gain = this.gains.get(clip.id);
      const vol = clip.volume * fadeFactor(clip, t);
      if (gain) gain.gain.value = vol;
      else el.volume = Math.min(1, vol);
      if (!active) {
        if (!el.paused) el.pause();
        continue;
      }
      const target = (clip.inMs + (t - clip.startMs) * clip.speed) / 1000;
      if (el.playbackRate !== clip.speed) el.playbackRate = clip.speed;
      if (this.playing) {
        if (el.paused) el.play().catch(() => {});
        if (Math.abs(el.currentTime - target) > 0.3) el.currentTime = target;
      } else {
        if (!el.paused) el.pause();
        if (Math.abs(el.currentTime - target) > 0.04) el.currentTime = target;
      }
    }
  }

  // ---------- drawing ----------
  draw() {
    const { ctx, canvas, project } = this;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!project) return;
    const t = this.time;

    const videoTracks = project.tracks.filter((tr) => tr.kind === 'video').sort((a, b) => a.position - b.position);
    for (const track of videoTracks) {
      for (const clip of project.clips) {
        if (clip.trackId !== track.id || t < clip.startMs || t >= clipEnd(clip)) continue;
        const el = this.els.get(clip.id);
        if (!el) continue;
        const ready = el instanceof HTMLVideoElement ? el.readyState >= 2 : el instanceof HTMLImageElement ? el.complete && el.naturalWidth > 0 : false;
        if (!ready) continue;
        const sw = el instanceof HTMLVideoElement ? el.videoWidth : (el as HTMLImageElement).naturalWidth;
        const sh = el instanceof HTMLVideoElement ? el.videoHeight : (el as HTMLImageElement).naturalHeight;
        const fit = Math.min(canvas.width / sw, canvas.height / sh) * ((clip.scale ?? 100) / 100);
        const w = sw * fit;
        const h = sh * fit;
        ctx.save();
        ctx.globalAlpha = fadeFactor(clip, t) * ((clip.opacity ?? 100) / 100);
        ctx.filter = clipFilter(clip);
        // Wipe transition: reveal this clip across the outgoing one underneath.
        const wipeMs = clip.transitionMs ?? 0;
        if (clip.transitionIn && clip.transitionIn !== 'none' && wipeMs > 0 && t - clip.startMs < wipeMs) {
          const progress = Math.max(0, Math.min(1, (t - clip.startMs) / wipeMs));
          ctx.beginPath();
          if (clip.transitionIn === 'wipe-right') ctx.rect(0, 0, canvas.width * progress, canvas.height);
          else if (clip.transitionIn === 'wipe-left') ctx.rect(canvas.width * (1 - progress), 0, canvas.width * progress, canvas.height);
          else if (clip.transitionIn === 'wipe-down') ctx.rect(0, 0, canvas.width, canvas.height * progress);
          else ctx.rect(0, canvas.height * (1 - progress), canvas.width, canvas.height * progress);
          ctx.clip();
        }
        const source = this.processed(clip, el as CanvasImageSource, w, h);
        ctx.translate(((clip.posX ?? 50) / 100) * canvas.width, ((clip.posY ?? 50) / 100) * canvas.height);
        if (clip.rotation) ctx.rotate((clip.rotation * Math.PI) / 180);
        ctx.drawImage(source, -w / 2, -h / 2, w, h);
        ctx.restore();
      }
    }

    const scale = canvas.width / 1080;
    for (const item of project.texts) {
      if (t >= item.startMs && t < textEnd(item)) this.drawText(item, scale, t);
    }
  }

  /**
   * Chroma key and background removal share one offscreen pass at (capped) draw
   * size, so preview and export match. The canvas is reused per clip.
   */
  private processed(clip: Clip, el: CanvasImageSource, w: number, h: number): CanvasImageSource {
    if (!clip.chromaEnabled && !clip.bgRemove) return el;
    const cap = Math.min(1, 960 / Math.max(w, h));
    const pw = Math.max(2, Math.round(w * cap));
    const ph = Math.max(2, Math.round(h * cap));
    let off = this.scratch.get(clip.id);
    if (!off) {
      off = document.createElement('canvas');
      this.scratch.set(clip.id, off);
    }
    if (off.width !== pw || off.height !== ph) {
      off.width = pw;
      off.height = ph;
    }
    const octx = off.getContext('2d', { willReadFrequently: true })!;
    octx.globalCompositeOperation = 'source-over';
    octx.clearRect(0, 0, pw, ph);
    octx.drawImage(el, 0, 0, pw, ph);

    if (clip.bgRemove) {
      const now = performance.now();
      if (!this.maskBusy.has(clip.id) && now - (this.maskAt.get(clip.id) ?? 0) > 120) {
        this.maskBusy.add(clip.id);
        this.maskAt.set(clip.id, now);
        personMask(el)
          .then((mask) => {
            if (mask) {
              this.masks.set(clip.id, mask);
              this.draw();
            }
          })
          .catch(() => {})
          .finally(() => this.maskBusy.delete(clip.id));
      }
      const mask = this.masks.get(clip.id);
      if (mask) {
        octx.globalCompositeOperation = 'destination-in';
        octx.drawImage(mask, 0, 0, pw, ph);
        octx.globalCompositeOperation = 'source-over';
      }
      // No mask yet (model loading or unavailable): the clip shows as-is.
    }

    if (clip.chromaEnabled) {
      const [kr, kg, kb] = hexRgb(clip.chromaColor ?? '#00b140');
      const similarity = (clip.chromaSimilarity ?? 40) / 100;
      const smoothness = Math.max(0.01, ((clip.chromaSmoothness ?? 10) / 100) * 0.5);
      const threshold = similarity * 0.55;
      const img = octx.getImageData(0, 0, pw, ph);
      const d = img.data;
      const dominant = kr >= kg && kr >= kb ? 0 : kg >= kb ? 1 : 2;
      for (let i = 0; i < d.length; i += 4) {
        const dr = (d[i] - kr) / 255;
        const dg = (d[i + 1] - kg) / 255;
        const db = (d[i + 2] - kb) / 255;
        const dist = Math.sqrt(dr * dr + dg * dg + db * db) / Math.sqrt(3);
        if (dist < threshold + smoothness) {
          const k = Math.max(0, Math.min(1, (dist - threshold) / smoothness));
          d[i + 3] = Math.round(d[i + 3] * k);
          // Despill: pull the key colour's dominant channel back toward the others.
          const others = Math.max(d[i + ((dominant + 1) % 3)], d[i + ((dominant + 2) % 3)]);
          if (d[i + dominant] > others) d[i + dominant] = Math.round(others + (d[i + dominant] - others) * k);
        }
      }
      octx.putImageData(img, 0, 0);
    }
    return off;
  }

  private drawText(item: TextItem, scale: number, t: number) {
    const { ctx, canvas } = this;
    // Text animation: fade or pop in, gentle fade out at the end.
    const into = t - item.startMs;
    const left = textEnd(item) - t;
    let alpha = 1;
    let popScale = 1;
    if (item.anim === 'fade') alpha = Math.min(1, into / 400, left / 400);
    else if (item.anim === 'pop') {
      const k = Math.min(1, into / 350);
      popScale = 0.6 + 0.4 * (1 - Math.pow(1 - k, 3)) + Math.sin(k * Math.PI) * 0.08;
      alpha = Math.min(1, left / 300);
    }
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    const size = item.size * scale * popScale;
    ctx.font = `${item.weight} ${size}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxWidth = canvas.width * 0.9;
    const words = item.content.split(/\s+/);
    const lines: string[] = [];
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = w;
      } else line = test;
    }
    if (line) lines.push(line);
    const lh = size * 1.2;
    const x0 = ((item.x ?? 50) / 100) * canvas.width;
    const y0 = (item.y / 100) * canvas.height - ((lines.length - 1) * lh) / 2;
    if (item.kind === 'caption') {
      // Readable caption pill behind the words.
      const widest = Math.max(...lines.map((l) => Math.min(maxWidth, ctx.measureText(l).width)));
      const padX = size * 0.45;
      const padY = size * 0.28;
      const boxW = widest + padX * 2;
      const boxH = lines.length * lh + padY * 2;
      const boxX = Math.max(4, Math.min(canvas.width - boxW - 4, x0 - boxW / 2));
      const boxY = y0 - lh / 2 - padY;
      ctx.save();
      ctx.fillStyle = 'rgba(0,0,0,.72)';
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, Math.min(18 * scale + 6, boxH / 2));
      ctx.fill();
      ctx.restore();
    }
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2, size * 0.12);
    ctx.strokeStyle = 'rgba(0,0,0,.75)';
    ctx.fillStyle = item.color;
    if (item.kind === 'sticker') {
      ctx.shadowColor = 'rgba(0,0,0,.45)';
      ctx.shadowBlur = size * 0.08;
      ctx.shadowOffsetY = size * 0.04;
    }
    lines.forEach((l, i) => {
      if (item.kind !== 'sticker' || item.content.length > 2) ctx.strokeText(l, x0, y0 + i * lh, maxWidth);
      ctx.fillText(l, x0, y0 + i * lh, maxWidth);
    });
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.restore();
  }

  // ---------- export ----------
  /** Export needs canvas capture + MediaRecorder with a supported video type. */
  static exportSupported(): boolean {
    return typeof MediaRecorder !== 'undefined'
      && typeof HTMLCanvasElement !== 'undefined'
      && typeof HTMLCanvasElement.prototype.captureStream === 'function'
      && Player.pickMime() !== '';
  }

  static pickMime(): string {
    const options = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    return options.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ?? '';
  }

  /** Records the timeline in real time, so a 30 second video takes 30 seconds. Keep the tab in front. */
  async exportVideo(opts: { short: number; onProgress: (pct: number) => void; signal: AbortSignal }): Promise<{ blob: Blob; ext: 'mp4' | 'webm' }> {
    if (!this.project || this.duration === 0) throw new Error('Add something to the timeline first.');
    const mime = Player.pickMime();
    if (!mime || typeof this.canvas.captureStream !== 'function') throw new Error('This browser cannot export video. Chrome on Android or a computer works best; iPhone Safari export is limited on some iOS versions.');
    this.pause();
    this.exporting = true;
    this.resize(opts.short);
    this.ensureAudio();
    await this.actx?.resume();
    this.seek(0);
    // let video elements settle on the first frame
    await new Promise((r) => setTimeout(r, 400));
    if (opts.signal.aborted) {
      // cancelled while the setup was still running: undo it and stop here
      this.exporting = false;
      this.resize(540);
      this.seek(0);
      throw new DOMException('Export cancelled', 'AbortError');
    }
    this.draw();

    const stream = this.canvas.captureStream(this.project.fps);
    this.streamDest?.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const pixels = this.canvas.width * this.canvas.height;
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: Math.round(Math.min(16e6, Math.max(2e6, pixels * 5))) });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);

    const total = this.duration;
    const prev = this.onTime;
    const prevState = this.onState;

    return new Promise((resolve, reject) => {
      const cleanup = () => {
        this.onTime = prev;
        this.onState = prevState;
        this.exporting = false;
        this.resize(540);
        this.seek(0);
      };
      const abort = () => {
        this.pause();
        if (recorder.state !== 'inactive') recorder.stop();
        cleanup();
        reject(new DOMException('Export cancelled', 'AbortError'));
      };
      opts.signal.addEventListener('abort', abort, { once: true });
      recorder.onerror = () => {
        this.pause();
        cleanup();
        reject(new Error('The browser stopped recording. Try a lower resolution.'));
      };
      recorder.onstop = () => {
        if (opts.signal.aborted) return;
        cleanup();
        resolve({ blob: new Blob(chunks, { type: mime.split(';')[0] }), ext: mime.startsWith('video/mp4') ? 'mp4' : 'webm' });
      };
      this.onTime = (ms) => {
        prev(ms);
        opts.onProgress(Math.min(99, Math.round((ms / total) * 100)));
      };
      this.onState = (playing) => {
        prevState(playing);
        if (!playing && this.time >= total - 1 && recorder.state === 'recording') {
          setTimeout(() => recorder.state === 'recording' && recorder.stop(), 300);
        }
      };
      recorder.start(250);
      this.play();
    });
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    for (const el of this.els.values()) if (el instanceof HTMLMediaElement) el.pause();
    this.els.clear();
    this.actx?.close().catch(() => {});
  }
}

function hexRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [0, 177, 64];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Preset filter plus the clip's own brightness/contrast/saturation adjustments. */
function clipFilter(clip: Clip): string {
  const parts: string[] = [];
  const preset = FILTERS[clip.filter ?? 'none'];
  if (preset !== 'none') parts.push(preset);
  if ((clip.brightness ?? 100) !== 100) parts.push(`brightness(${(clip.brightness ?? 100) / 100})`);
  if ((clip.contrast ?? 100) !== 100) parts.push(`contrast(${(clip.contrast ?? 100) / 100})`);
  if ((clip.saturation ?? 100) !== 100) parts.push(`saturate(${(clip.saturation ?? 100) / 100})`);
  return parts.length ? parts.join(' ') : 'none';
}

export { clipLen };
