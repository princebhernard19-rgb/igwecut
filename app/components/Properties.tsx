'use client';
import { useSyncExternalStore } from 'react';
import { Copy, Scissors, Trash2 } from 'lucide-react';
import { bgRemoveStatus, subscribeBgRemove } from '@/lib/bgremove';
import { useEditor } from '@/lib/store';
import { Button, Field, inputClass } from './ui';
import type { Clip, Ratio, TextAnim, TransitionKey } from '@/lib/types';

const RATIOS: Ratio[] = ['9:16', '16:9', '1:1', '4:5'];

function Slider({ label, value, min, max, step, format, onStart, onChange }: {
  label: string; value: number; min: number; max: number; step: number; format: (v: number) => string; onStart: () => void; onChange: (v: number) => void;
}) {
  return (
    <label className="block text-sm text-text-muted">
      <span className="mb-1 flex justify-between"><span>{label}</span><span className="font-mono">{format(value)}</span></span>
      <input type="range" className="h-9 w-full touch-pan-y accent-[var(--color-accent)]" min={min} max={max} step={step} value={value}
        onPointerDown={onStart} onKeyDown={onStart} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

const TRANSITIONS: [TransitionKey, string][] = [['none', 'None'], ['wipe-right', 'Wipe →'], ['wipe-left', 'Wipe ←'], ['wipe-down', 'Wipe ↓'], ['wipe-up', 'Wipe ↑']];
const FILTER_NAMES: [import('@/lib/types').FilterKey, string][] = [['none', 'None'], ['mono', 'Mono'], ['warm', 'Warm'], ['cool', 'Cool'], ['vivid', 'Vivid'], ['faded', 'Faded'], ['soft', 'Soft']];

const BG_NOTES: Record<string, string> = {
  idle: 'Works best when a person is clearly in frame. The model downloads once, then runs in your browser.',
  loading: 'Loading the cutout model… the background will drop out in a moment.',
  ready: 'Cutout is on. Works best when a person is clearly in frame.',
  unavailable: 'The cutout model could not load (offline or blocked), so this clip keeps its background. Chroma key below still works.',
};

export function Properties() {
  const bgStatus = useSyncExternalStore(subscribeBgRemove, bgRemoveStatus, () => 'idle' as const);
  const project = useEditor((s) => s.project)!;
  const assets = useEditor((s) => s.assets);
  const selection = useEditor((s) => s.selection);
  const s = useEditor.getState();

  const clip = selection?.type === 'clip' ? project.clips.find((c) => c.id === selection.id) : undefined;
  const text = selection?.type === 'text' ? project.texts.find((t) => t.id === selection.id) : undefined;

  if (clip) {
    const setClip = (fn: (c: Clip) => void) => s.update((p) => fn(p.clips.find((c) => c.id === clip.id)!));
    const a = assets[clip.assetId];
    const hasSound = a?.kind !== 'image';
    return (
      <div className="space-y-5 p-4">
        <div>
          <h2 className="text-lg">Clip</h2>
          <p className="truncate text-sm text-text-muted" title={a?.name}>{a?.name}</p>
        </div>
        {hasSound && (
          <Slider label="Volume" value={Math.round(clip.volume * 100)} min={0} max={200} step={1} format={(v) => `${v}%`} onStart={s.checkpoint}
            onChange={(v) => s.update((p) => { p.clips.find((c) => c.id === clip.id)!.volume = v / 100; })} />
        )}
        {a?.kind !== 'image' && (
          <Slider label="Speed" value={clip.speed} min={0.25} max={4} step={0.25} format={(v) => `${v}x`} onStart={s.checkpoint}
            onChange={(v) => s.update((p) => { p.clips.find((c) => c.id === clip.id)!.speed = v; })} />
        )}
        <Slider label="Fade in" value={(clip.fadeInMs ?? 0) / 1000} min={0} max={3} step={0.25} format={(v) => `${v}s`} onStart={s.checkpoint}
          onChange={(v) => s.update((p) => { p.clips.find((c) => c.id === clip.id)!.fadeInMs = Math.round(v * 1000); })} />
        <Slider label="Fade out" value={(clip.fadeOutMs ?? 0) / 1000} min={0} max={3} step={0.25} format={(v) => `${v}s`} onStart={s.checkpoint}
          onChange={(v) => s.update((p) => { p.clips.find((c) => c.id === clip.id)!.fadeOutMs = Math.round(v * 1000); })} />
        {a?.kind !== 'audio' && (
          <div>
            <p className="mb-2 text-sm text-text-muted">Transition into this clip</p>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Transition">
              {TRANSITIONS.map(([key, label]) => (
                <Button key={key} size="sm" variant={(clip.transitionIn ?? 'none') === key ? 'primary' : 'secondary'} aria-pressed={(clip.transitionIn ?? 'none') === key}
                  onClick={() => s.applyTransition(clip.id, key, clip.transitionMs || 600)}>{label}</Button>
              ))}
            </div>
            {(clip.transitionIn ?? 'none') !== 'none' && (
              <div className="mt-3">
                <Slider label="Wipe length" value={(clip.transitionMs ?? 600) / 1000} min={0.2} max={2} step={0.1} format={(v) => `${v.toFixed(1)}s`} onStart={s.checkpoint}
                  onChange={(v) => s.update((p) => { p.clips.find((c) => c.id === clip.id)!.transitionMs = Math.round(v * 1000); })} />
                <p className="mt-1 text-xs text-text-muted">The clip overlaps the one before it so the wipe reveals it.</p>
              </div>
            )}
          </div>
        )}
        {a?.kind !== 'audio' && (
          <div>
            <p className="mb-2 text-sm text-text-muted">Filter</p>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Filter">
              {FILTER_NAMES.map(([key, label]) => (
                <Button key={key} size="sm" variant={(clip.filter ?? 'none') === key ? 'primary' : 'secondary'} aria-pressed={(clip.filter ?? 'none') === key}
                  onClick={() => { s.checkpoint(); s.update((p) => { p.clips.find((c) => c.id === clip.id)!.filter = key; }); }}>{label}</Button>
              ))}
            </div>
          </div>
        )}
        {a?.kind !== 'audio' && (
          <div className="space-y-3">
            <p className="text-sm text-text-muted">Background</p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={!!clip.bgRemove} onChange={(e) => { s.checkpoint(); setClip((c) => { c.bgRemove = e.target.checked; }); }} />
              Remove background (auto cutout)
            </label>
            {clip.bgRemove && <p role="status" className="text-xs text-text-muted">{BG_NOTES[bgStatus]}</p>}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-5 w-5 shrink-0" checked={!!clip.chromaEnabled} onChange={(e) => { s.checkpoint(); setClip((c) => { c.chromaEnabled = e.target.checked; c.chromaColor = c.chromaColor ?? '#00b140'; c.chromaSimilarity = c.chromaSimilarity ?? 40; c.chromaSmoothness = c.chromaSmoothness ?? 10; }); }} />
              Chroma key (green screen)
            </label>
            {clip.chromaEnabled && (
              <div className="space-y-3">
                <Field label="Key colour">
                  <input type="color" aria-label="Chroma key colour" className="h-11 w-16 rounded-md border border-border-input bg-surface" value={clip.chromaColor ?? '#00b140'} onFocus={s.checkpoint} onChange={(e) => setClip((c) => { c.chromaColor = e.target.value; })} />
                </Field>
                <Slider label="Similarity" value={clip.chromaSimilarity ?? 40} min={0} max={100} step={1} format={(v) => `${v}%`} onStart={s.checkpoint} onChange={(v) => setClip((c) => { c.chromaSimilarity = v; })} />
                <Slider label="Smoothness" value={clip.chromaSmoothness ?? 10} min={0} max={100} step={1} format={(v) => `${v}%`} onStart={s.checkpoint} onChange={(v) => setClip((c) => { c.chromaSmoothness = v; })} />
                <p className="text-xs text-text-muted">Put this clip on a lane above another clip to see through the keyed colour.</p>
              </div>
            )}
          </div>
        )}
        {a?.kind !== 'audio' && (
          <div className="space-y-3">
            <p className="text-sm text-text-muted">Adjust</p>
            <Slider label="Brightness" value={clip.brightness ?? 100} min={0} max={200} step={1} format={(v) => `${v}%`} onStart={s.checkpoint} onChange={(v) => setClip((c) => { c.brightness = v; })} />
            <Slider label="Contrast" value={clip.contrast ?? 100} min={0} max={200} step={1} format={(v) => `${v}%`} onStart={s.checkpoint} onChange={(v) => setClip((c) => { c.contrast = v; })} />
            <Slider label="Saturation" value={clip.saturation ?? 100} min={0} max={200} step={1} format={(v) => `${v}%`} onStart={s.checkpoint} onChange={(v) => setClip((c) => { c.saturation = v; })} />
          </div>
        )}
        {a?.kind !== 'audio' && (
          <div className="space-y-3">
            <p className="text-sm text-text-muted">Transform</p>
            <Slider label="Scale" value={clip.scale ?? 100} min={10} max={300} step={1} format={(v) => `${v}%`} onStart={s.checkpoint} onChange={(v) => setClip((c) => { c.scale = v; })} />
            <Slider label="Position across" value={clip.posX ?? 50} min={0} max={100} step={1} format={(v) => `${v}%`} onStart={s.checkpoint} onChange={(v) => setClip((c) => { c.posX = v; })} />
            <Slider label="Position down" value={clip.posY ?? 50} min={0} max={100} step={1} format={(v) => `${v}%`} onStart={s.checkpoint} onChange={(v) => setClip((c) => { c.posY = v; })} />
            <Slider label="Opacity" value={clip.opacity ?? 100} min={0} max={100} step={1} format={(v) => `${v}%`} onStart={s.checkpoint} onChange={(v) => setClip((c) => { c.opacity = v; })} />
            <Slider label="Rotation" value={clip.rotation ?? 0} min={-180} max={180} step={1} format={(v) => `${v}°`} onStart={s.checkpoint} onChange={(v) => setClip((c) => { c.rotation = v; })} />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={s.splitAtPlayhead}><Scissors size={16} aria-hidden /> Split</Button>
          <Button onClick={s.duplicateSelected}><Copy size={16} aria-hidden /> Duplicate</Button>
          <Button variant="danger" onClick={s.deleteSelected}><Trash2 size={16} aria-hidden /> Delete</Button>
        </div>
      </div>
    );
  }

  if (text) {
    const set = (fn: (t: import("@/lib/types").TextItem) => void) => s.update((p) => fn(p.texts.find((t) => t.id === text.id)!));
    return (
      <div className="space-y-5 p-4">
        <h2 className="text-lg">{text.kind === 'caption' ? 'Caption' : text.kind === 'sticker' ? 'Sticker' : 'Text'}</h2>
        <Field label="Words">
          <textarea className={`${inputClass} h-20 py-2`} value={text.content} onFocus={s.checkpoint} onChange={(e) => set((t) => { t.content = e.target.value; })} />
        </Field>
        <Slider label="Size" value={text.size} min={24} max={320} step={2} format={(v) => `${v}`} onStart={s.checkpoint} onChange={(v) => set((t) => { t.size = v; })} />
        <Slider label="Height on screen" value={text.y} min={8} max={92} step={1} format={(v) => `${v}%`} onStart={s.checkpoint} onChange={(v) => set((t) => { t.y = v; })} />
        <Slider label="Across the screen" value={text.x ?? 50} min={8} max={92} step={1} format={(v) => `${v}%`} onStart={s.checkpoint} onChange={(v) => set((t) => { t.x = v; })} />
        <div>
          <p className="mb-2 text-sm text-text-muted">Animation</p>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Text animation">
            {([['none', 'None'], ['fade', 'Fade'], ['pop', 'Pop']] as [TextAnim, string][]).map(([key, label]) => (
              <Button key={key} size="sm" variant={(text.anim ?? 'none') === key ? 'primary' : 'secondary'} aria-pressed={(text.anim ?? 'none') === key}
                onClick={() => { s.checkpoint(); set((t) => { t.anim = key; }); }}>{label}</Button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Field label="Colour"><input type="color" aria-label="Text colour" className="h-11 w-16 rounded-md border border-border-input bg-surface" value={text.color} onFocus={s.checkpoint} onChange={(e) => set((t) => { t.color = e.target.value; })} /></Field>
          <label className="mt-5 flex items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5 shrink-0" checked={text.weight >= 700} onChange={(e) => { s.checkpoint(); set((t) => { t.weight = e.target.checked ? 700 : 400; }); }} /> Bold</label>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={s.duplicateSelected}><Copy size={16} aria-hidden /> Duplicate</Button>
          <Button variant="danger" onClick={s.deleteSelected}><Trash2 size={16} aria-hidden /> Delete</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-4">
      <h2 className="text-lg">Project</h2>
      <Field label="Name">
        <input className={inputClass} value={project.name} onFocus={s.checkpoint} onChange={(e) => s.update((p) => { p.name = e.target.value; })} />
      </Field>
      <div>
        <p className="mb-2 text-sm text-text-muted">Shape</p>
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Aspect ratio">
          {RATIOS.map((r) => (
            <Button key={r} size="sm" variant={project.ratio === r ? 'primary' : 'secondary'} aria-pressed={project.ratio === r} onClick={() => s.setRatio(r)}>{r}</Button>
          ))}
        </div>
      </div>
      <p className="text-sm text-text-muted">Select a clip or text on the timeline to edit it.</p>
    </div>
  );
}
