'use client';
import { useMemo, useRef } from 'react';
import { Image as ImageIcon, Music, Type, Video, ZoomIn, ZoomOut } from 'lucide-react';
import { useEditor } from '@/lib/store';
import { MIN_LEN_MS, clipEnd, clipLen, projectDuration, textEnd, formatTime } from '@/lib/timeline';
import { playerRef } from '@/lib/playerRef';
import type { Clip, TrackKind } from '@/lib/types';
import { IconButton } from './ui';

const LABEL_W = 44;
const trackStyle: Record<TrackKind, string> = {
  video: 'bg-track-video',
  audio: 'bg-track-audio',
  text: 'bg-track-text',
};
const trackIcon = { video: Video, audio: Music, text: Type } as const;

export function Timeline() {
  const project = useEditor((s) => s.project)!;
  const assets = useEditor((s) => s.assets);
  const selection = useEditor((s) => s.selection);
  const time = useEditor((s) => s.time);
  const zoom = useEditor((s) => s.zoom);
  const { select, setZoom, addAssetToTimeline } = useEditor.getState();
  const scroller = useRef<HTMLDivElement>(null);

  const duration = projectDuration(project);
  const width = Math.max(900, (duration / 1000 + 12) * zoom);
  const px = (ms: number) => (ms / 1000) * zoom;
  const tracks = useMemo(() => [...project.tracks].sort((a, b) => b.position - a.position), [project.tracks]);
  const isEmpty = project.clips.length === 0 && project.texts.length === 0;

  const step = zoom >= 120 ? 1 : zoom >= 50 ? 2 : zoom >= 30 ? 5 : 10;
  const ticks = Array.from({ length: Math.ceil(width / zoom / step) + 1 }, (_, i) => i * step);

  function seekFromEvent(clientX: number) {
    const rect = scroller.current!.getBoundingClientRect();
    const x = clientX - rect.left + scroller.current!.scrollLeft - LABEL_W;
    playerRef.current?.seek(Math.max(0, (x / zoom) * 1000));
  }

  function scrub(e: React.PointerEvent) {
    e.preventDefault();
    seekFromEvent(e.clientX);
    const move = (ev: PointerEvent) => seekFromEvent(ev.clientX);
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  function snapPoints(excludeId: string): number[] {
    const pts = [0, playerRef.current?.time ?? 0];
    for (const c of project.clips) if (c.id !== excludeId) pts.push(c.startMs, clipEnd(c));
    for (const t of project.texts) if (t.id !== excludeId) pts.push(t.startMs, textEnd(t));
    return pts;
  }

  function startDrag(e: React.PointerEvent, type: 'clip' | 'text', id: string, mode: 'move' | 'left' | 'right') {
    e.stopPropagation();
    e.preventDefault();
    select({ type, id });
    const st = useEditor.getState();
    const orig = type === 'clip' ? { ...st.project!.clips.find((c) => c.id === id)! } : { ...st.project!.texts.find((t) => t.id === id)! };
    const x0 = e.clientX;
    const threshold = (8 / zoom) * 1000;
    const pts = snapPoints(id);
    const snap = (v: number) => {
      let best = v;
      let d = threshold;
      for (const p of pts) if (Math.abs(p - v) < d) { d = Math.abs(p - v); best = p; }
      return best;
    };
    let moved = false;

    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - x0;
      if (!moved) {
        if (Math.abs(dx) < 3) return;
        useEditor.getState().checkpoint();
        moved = true;
      }
      const dMs = (dx / zoom) * 1000;
      useEditor.getState().update((p) => {
        if (type === 'clip') {
          const o = orig as Clip;
          const c = p.clips.find((x) => x.id === id)!;
          const asset = useEditor.getState().assets[o.assetId];
          const len = clipLen(o);
          if (mode === 'move') {
            let s = Math.max(0, o.startMs + dMs);
            const a = snap(s);
            const b = snap(s + len) - len;
            s = Math.abs(a - s) <= Math.abs(b - s) ? a : b;
            c.startMs = Math.max(0, Math.round(s));
            // moving up or down onto another lane of the same kind
            const lane = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('[data-track-id]') as HTMLElement | null;
            const want = asset?.kind === 'audio' ? 'audio' : 'video';
            if (lane && lane.dataset.trackKind === want && lane.dataset.trackId) c.trackId = lane.dataset.trackId;
          } else if (mode === 'left') {
            let s = snap(o.startMs + dMs);
            let delta = s - o.startMs;
            delta = Math.max(delta, -o.inMs / o.speed);
            delta = Math.min(delta, len - MIN_LEN_MS);
            c.startMs = Math.round(o.startMs + delta);
            c.inMs = Math.round(o.inMs + delta * o.speed);
          } else {
            const end = snap(o.startMs + len + dMs);
            let out = o.inMs + (end - o.startMs) * o.speed;
            out = Math.max(out, o.inMs + MIN_LEN_MS * o.speed);
            if (asset && asset.kind !== 'image') out = Math.min(out, asset.durationMs);
            c.outMs = Math.round(out);
          }
        } else {
          const o = orig as { startMs: number; durationMs: number };
          const t = p.texts.find((x) => x.id === id)!;
          if (mode === 'move') t.startMs = Math.max(0, Math.round(snap(o.startMs + dMs)));
          else if (mode === 'left') {
            const s = Math.min(snap(Math.max(0, o.startMs + dMs)), o.startMs + o.durationMs - MIN_LEN_MS);
            t.durationMs = Math.round(o.startMs + o.durationMs - s);
            t.startMs = Math.round(s);
          } else t.durationMs = Math.round(Math.max(MIN_LEN_MS, snap(o.startMs + o.durationMs + dMs) - o.startMs));
        }
      });
    };

    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (moved && type === 'clip' && mode === 'move') resolveOverlap(id);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }

  function resolveOverlap(id: string) {
    useEditor.getState().update((p) => {
      const me = p.clips.find((c) => c.id === id);
      if (!me) return;
      const len = clipLen(me);
      const others = p.clips.filter((c) => c.trackId === me.trackId && c.id !== id);
      for (let i = 0; i <= others.length; i++) {
        const hit = others.find((o) => me.startMs < clipEnd(o) - 1 && me.startMs + len > o.startMs + 1);
        if (!hit) return;
        const center = me.startMs + len / 2;
        const mid = hit.startMs + clipLen(hit) / 2;
        me.startMs = center >= mid ? Math.ceil(clipEnd(hit)) : Math.max(0, Math.round(hit.startMs - len));
      }
      me.startMs = Math.ceil(others.reduce((m, o) => Math.max(m, clipEnd(o)), 0));
    });
  }

  return (
    <section aria-label="Timeline" className="flex h-full min-h-0 flex-col border-t border-border bg-timeline-bg">
      <div className="flex h-11 shrink-0 items-center justify-between gap-1 border-b border-border px-2 text-sm text-text-muted sm:px-3">
        <span className="font-mono">{formatTime(time)} / {formatTime(duration)}</span>
        <span className="flex items-center gap-1">
          <button type="button" aria-label="Add video layer" className="min-h-10 rounded-md px-2 text-xs hover:bg-surface-raised" onClick={() => useEditor.getState().addTrack('video')}>+ Video<span className="hidden sm:inline"> layer</span></button>
          <button type="button" aria-label="Add audio lane" className="min-h-10 rounded-md px-2 text-xs hover:bg-surface-raised" onClick={() => useEditor.getState().addTrack('audio')}>+ Audio<span className="hidden sm:inline"> lane</span></button>
          <IconButton label="Zoom out" onClick={() => setZoom(zoom / 1.4)}><ZoomOut size={16} /></IconButton>
          <IconButton label="Zoom in" onClick={() => setZoom(zoom * 1.4)}><ZoomIn size={16} /></IconButton>
        </span>
      </div>

      <div
        ref={scroller}
        className="relative min-h-0 flex-1 touch-pan-x touch-pan-y overflow-auto overscroll-contain"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          const id = e.dataTransfer.getData('text/asset-id');
          if (id) { e.preventDefault(); addAssetToTimeline(id); }
        }}
      >
        <div style={{ width: width + LABEL_W }} className="relative">
          {/* ruler */}
          <div className="sticky top-0 z-20 flex h-8 touch-none border-b border-border bg-timeline-bg" onPointerDown={scrub} style={{ cursor: 'col-resize' }}>
            <div style={{ width: LABEL_W }} className="sticky left-0 z-30 shrink-0 bg-timeline-bg" />
            <div className="relative" style={{ width }}>
              {ticks.map((s) => (
                <span key={s} className="absolute top-0 h-full border-l border-border pl-1 font-mono text-xs text-text-muted" style={{ left: s * zoom }}>
                  {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}
                </span>
              ))}
            </div>
          </div>

          {/* lanes */}
          {tracks.map((track) => {
            const Icon = trackIcon[track.kind];
            return (
              <div key={track.id} data-track-id={track.id} data-track-kind={track.kind} className="flex h-[52px] border-b border-border">
                <div style={{ width: LABEL_W }} className="sticky left-0 z-10 grid shrink-0 place-items-center bg-timeline-bg text-text-muted">
                  <Icon size={16} aria-hidden />
                  <span className="sr-only">{track.kind} track</span>
                </div>
                <div className="relative" style={{ width }} onPointerDown={(e) => { select(null); scrub(e); }}>
                  {project.clips.filter((c) => c.trackId === track.id).map((c) => {
                    const a = assets[c.assetId];
                    const selected = selection?.type === 'clip' && selection.id === c.id;
                    const w = Math.max(28, px(clipLen(c)));
                    return (
                      <div
                        key={c.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`${a?.kind ?? 'clip'} ${a?.name ?? ''}, starts ${formatTime(c.startMs)}, length ${formatTime(clipLen(c))}`}
                        aria-pressed={selected}
                        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), select({ type: 'clip', id: c.id }))}
                        onPointerDown={(e) => startDrag(e, 'clip', c.id, 'move')}
                        className={`absolute top-1 flex h-11 touch-none cursor-grab select-none items-center overflow-hidden rounded-sm px-3 text-xs font-medium text-on-track ${trackStyle[track.kind]} ${selected ? 'outline outline-2 outline-focus-ring' : ''}`}
                        style={{ left: px(c.startMs), width: w }}
                      >
                        {a?.kind === 'image' && <ImageIcon size={12} className="mr-1 shrink-0" aria-hidden />}
                        <span className="truncate">{a?.name ?? 'Missing file'}</span>
                        <Handle side="left" onDown={(e) => startDrag(e, 'clip', c.id, 'left')} />
                        <Handle side="right" onDown={(e) => startDrag(e, 'clip', c.id, 'right')} />
                      </div>
                    );
                  })}
                  {project.texts.filter((t) => t.trackId === track.id).map((t) => {
                    const selected = selection?.type === 'text' && selection.id === t.id;
                    return (
                      <div
                        key={t.id}
                        role="button"
                        tabIndex={0}
                        aria-label={`text ${t.content}, starts ${formatTime(t.startMs)}`}
                        aria-pressed={selected}
                        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), select({ type: 'text', id: t.id }))}
                        onPointerDown={(e) => startDrag(e, 'text', t.id, 'move')}
                        className={`absolute top-1 flex h-11 touch-none cursor-grab select-none items-center overflow-hidden rounded-sm px-3 text-xs font-medium text-on-track ${trackStyle.text} ${selected ? 'outline outline-2 outline-focus-ring' : ''}`}
                        style={{ left: px(t.startMs), width: Math.max(28, px(t.durationMs)) }}
                      >
                        <span className="truncate">{t.content}</span>
                        <Handle side="left" onDown={(e) => startDrag(e, 'text', t.id, 'left')} />
                        <Handle side="right" onDown={(e) => startDrag(e, 'text', t.id, 'right')} />
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {isEmpty && (
            <p className="pointer-events-none absolute left-16 top-24 max-w-[70vw] text-text-muted">Add media from the Media tab to start your edit</p>
          )}

          {/* playhead */}
          <div className="pointer-events-none absolute bottom-0 top-0 z-20 w-0.5 bg-playhead" style={{ left: LABEL_W + px(time) - 1 }}>
            <div className="absolute -left-[5px] top-0 h-0 w-0 border-x-[6px] border-t-[8px] border-x-transparent border-t-playhead" />
          </div>
        </div>
      </div>
    </section>
  );
}

function Handle({ side, onDown }: { side: 'left' | 'right'; onDown: (e: React.PointerEvent) => void }) {
  return (
    <span
      aria-hidden
      onPointerDown={onDown}
      className={`absolute top-0 h-full w-4 touch-none cursor-ew-resize bg-black/25 hover:bg-black/45 lg:w-2 ${side === 'left' ? 'left-0' : 'right-0'}`}
    />
  );
}
