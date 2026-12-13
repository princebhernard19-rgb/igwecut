import { create } from 'zustand';
import { produce } from 'immer';
import type { Asset, Clip, Project, Ratio, TextItem, Track, TransitionKey } from './types';
import { IMAGE_DEFAULT_MS, MIN_LEN_MS, clipEnd, clipLen, uid } from './timeline';
import { TEMPLATES } from './templates';

export type Selection = { type: 'clip' | 'text'; id: string } | null;

interface EditorState {
  project: Project | null;
  assets: Record<string, Asset>;
  selection: Selection;
  time: number;
  playing: boolean;
  zoom: number; // pixels per second
  past: Project[];
  future: Project[];

  load: (project: Project, assets: Asset[]) => void;
  addAssets: (assets: Asset[]) => void;
  checkpoint: () => void;
  update: (fn: (p: Project) => void) => void;
  undo: () => void;
  redo: () => void;
  select: (s: Selection) => void;
  setTime: (ms: number) => void;
  setPlaying: (v: boolean) => void;
  setZoom: (z: number) => void;

  rename: (name: string) => void;
  setRatio: (r: Ratio) => void;
  addAssetToTimeline: (assetId: string, atMs?: number) => void;
  addSticker: (content: string) => void;
  addCaptions: (captions: Omit<TextItem, 'id' | 'trackId'>[], replaceSourceClipId?: string) => number;
  applyTransition: (clipId: string, key: TransitionKey, durationMs?: number) => void;
  applyTemplate: (templateId: string) => void;
  addTrack: (kind: 'video' | 'audio') => void;
  addText: () => void;
  splitAtPlayhead: () => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
}

const trackOf = (p: Project, kind: 'video' | 'audio' | 'text') => p.tracks.find((t) => t.kind === kind)!;

export const useEditor = create<EditorState>((set, get) => ({
  project: null,
  assets: {},
  selection: null,
  time: 0,
  playing: false,
  zoom: 80,
  past: [],
  future: [],

  load: (project, assets) =>
    set({ project, assets: Object.fromEntries(assets.map((a) => [a.id, a])), selection: null, time: 0, past: [], future: [] }),
  addAssets: (assets) => set((s) => ({ assets: { ...s.assets, ...Object.fromEntries(assets.map((a) => [a.id, a])) } })),

  checkpoint: () =>
    set((s) => (s.project ? { past: [...s.past.slice(-99), s.project], future: [] } : s)),

  update: (fn) => set((s) => (s.project ? { project: produce(s.project, fn) } : s)),

  undo: () =>
    set((s) => {
      if (!s.project || s.past.length === 0) return s;
      const prev = s.past[s.past.length - 1];
      return { project: prev, past: s.past.slice(0, -1), future: [s.project, ...s.future], selection: null };
    }),
  redo: () =>
    set((s) => {
      if (!s.project || s.future.length === 0) return s;
      const [next, ...rest] = s.future;
      return { project: next, future: rest, past: [...s.past, s.project], selection: null };
    }),

  select: (selection) => set({ selection }),
  setTime: (time) => set({ time }),
  setPlaying: (playing) => set({ playing }),
  setZoom: (zoom) => set({ zoom: Math.max(20, Math.min(400, zoom)) }),

  rename: (name) => {
    get().checkpoint();
    get().update((p) => {
      p.name = name;
    });
  },
  setRatio: (r) => {
    get().checkpoint();
    get().update((p) => {
      p.ratio = r;
    });
  },

  addTrack: (kind) => {
    const { project } = get();
    if (!project) return;
    if (project.tracks.filter((t) => t.kind === kind).length >= 4) return;
    get().checkpoint();
    get().update((p) => {
      const asc = [...p.tracks].sort((a, b) => a.position - b.position);
      let at = -1;
      asc.forEach((t, i) => { if (t.kind === kind) at = i; });
      asc.splice(at + 1, 0, { id: uid(), kind, position: 0 });
      asc.forEach((t, i) => { t.position = i; });
      p.tracks = asc;
    });
  },

  addAssetToTimeline: (assetId, atMs) => {
    const { project, assets } = get();
    const asset = assets[assetId];
    if (!project || !asset) return;
    const kind = asset.kind === 'audio' ? 'audio' : 'video';
    const lengthMs = asset.kind === 'image' ? IMAGE_DEFAULT_MS : asset.durationMs;
    let track = trackOf(project, kind);
    let startMs: number;
    if (atMs === undefined) {
      startMs = Math.round(project.clips.filter((c) => c.trackId === track.id).reduce((m, c) => Math.max(m, clipEnd(c)), 0));
    } else {
      // Voiceover and generated speech land at the playhead. Use a lane that is
      // free there, adding one (up to four) rather than covering existing audio.
      startMs = Math.max(0, Math.round(atMs));
      const lanes = project.tracks.filter((t) => t.kind === kind).sort((a, b) => a.position - b.position);
      const free = lanes.find((lane) => !project.clips.some((c) => c.trackId === lane.id && startMs < clipEnd(c) && startMs + lengthMs > c.startMs));
      if (free) track = free;
      else if (lanes.length < 4) {
        const lane: Track = { id: uid(), kind, position: 0 };
        get().checkpoint();
        get().update((p) => {
          const asc = [...p.tracks].sort((a, b) => a.position - b.position);
          let at = -1;
          asc.forEach((t, i) => { if (t.kind === kind) at = i; });
          asc.splice(at + 1, 0, lane);
          asc.forEach((t, i) => { t.position = i; });
          p.tracks = asc;
        });
        track = lane;
      }
    }
    const clip: Clip = {
      id: uid(),
      trackId: track.id,
      assetId,
      startMs,
      inMs: 0,
      outMs: lengthMs,
      speed: 1,
      volume: 1,
    };
    if (atMs === undefined || track === trackOf(project, kind)) get().checkpoint();
    get().update((p) => {
      p.clips.push(clip);
    });
    set({ selection: { type: 'clip', id: clip.id } });
  },

  addSticker: (content) => {
    const { project, time } = get();
    if (!project) return;
    const item: TextItem = {
      id: uid(),
      trackId: trackOf(project, 'text').id,
      content,
      startMs: Math.round(time),
      durationMs: 3000,
      size: content.length <= 2 ? 180 : 72,
      color: '#ffffff',
      weight: 800,
      y: 30,
      x: 50,
      kind: 'sticker',
    };
    get().checkpoint();
    get().update((p) => {
      p.texts.push(item);
    });
    set({ selection: { type: 'text', id: item.id } });
  },

  addCaptions: (captions, replaceSourceClipId) => {
    const { project } = get();
    if (!project || captions.length === 0) return 0;
    const trackId = trackOf(project, 'text').id;
    get().checkpoint();
    get().update((p) => {
      if (replaceSourceClipId) {
        p.texts = p.texts.filter((t) => !(t.kind === 'caption' && t.sourceClipId === replaceSourceClipId));
      }
      for (const caption of captions) p.texts.push({ ...caption, id: uid(), trackId, kind: 'caption' });
      p.texts.sort((a, b) => a.startMs - b.startMs);
    });
    return captions.length;
  },

  applyTransition: (clipId, key, durationMs = 600) => {
    const { project } = get();
    if (!project) return;
    get().checkpoint();
    get().update((p) => {
      const clip = p.clips.find((c) => c.id === clipId);
      if (!clip) return;
      clip.transitionIn = key;
      clip.transitionMs = key === 'none' ? 0 : Math.max(200, Math.min(2000, Math.round(durationMs)));
      if (key === 'none') return;
      // A wipe needs the outgoing picture underneath, so overlap the previous
      // clip on the same lane by the transition length.
      const previous = p.clips
        .filter((c) => c.trackId === clip.trackId && c.id !== clip.id && c.startMs < clip.startMs)
        .sort((a, b) => clipEnd(b) - clipEnd(a))[0];
      if (previous) {
        const overlapStart = Math.round(clipEnd(previous) - clip.transitionMs);
        if (overlapStart < clip.startMs && overlapStart > previous.startMs + MIN_LEN_MS) clip.startMs = overlapStart;
      }
    });
  },

  applyTemplate: (templateId) => {
    const { project } = get();
    const template = TEMPLATES.find((t) => t.id === templateId);
    if (!project || !template) return;
    get().checkpoint();
    get().update((p) => {
      p.ratio = template.ratio;
      // The text track should always exist, but never assume it.
      let textTrack = p.tracks.find((t) => t.kind === 'text');
      if (!textTrack) {
        textTrack = { id: uid(), kind: 'text', position: p.tracks.length };
        p.tracks.push(textTrack);
      }
      for (const item of template.items) {
        p.texts.push({ ...item, id: uid(), trackId: textTrack.id, x: item.x ?? 50, kind: item.kind ?? 'text' });
      }
      p.texts.sort((a, b) => a.startMs - b.startMs);
      if (template.filter || template.transition) {
        const videoTrackIds = new Set(p.tracks.filter((t) => t.kind === 'video').map((t) => t.id));
        const clips = p.clips.filter((c) => videoTrackIds.has(c.trackId)).sort((a, b) => a.startMs - b.startMs);
        clips.forEach((clip, i) => {
          if (template.filter) clip.filter = template.filter;
          if (template.transition && i > 0) {
            clip.transitionIn = template.transition;
            clip.transitionMs = 600;
          }
        });
      }
    });
    set({ selection: null, time: 0 });
  },

  addText: () => {
    const { project, time } = get();
    if (!project) return;
    const item: TextItem = {
      id: uid(),
      trackId: trackOf(project, 'text').id,
      content: 'Your text here',
      startMs: Math.round(time),
      durationMs: 3000,
      size: 96,
      color: '#ffffff',
      weight: 700,
      y: 50,
    };
    get().checkpoint();
    get().update((p) => {
      p.texts.push(item);
    });
    set({ selection: { type: 'text', id: item.id } });
  },

  splitAtPlayhead: () => {
    const { project, selection, time } = get();
    if (!project) return;
    const t = Math.round(time);
    const inside = (c: Clip) => t > c.startMs + MIN_LEN_MS && t < clipEnd(c) - MIN_LEN_MS;
    let target = selection?.type === 'clip' ? project.clips.find((c) => c.id === selection.id && inside(c)) : undefined;
    if (!target) target = project.clips.find(inside);
    if (!target) return;
    const id = target.id;
    const newId = uid();
    get().checkpoint();
    get().update((p) => {
      const c = p.clips.find((x) => x.id === id)!;
      const cut = Math.round(c.inMs + (t - c.startMs) * c.speed);
      const right: Clip = { ...c, id: newId, startMs: t, inMs: cut };
      c.outMs = cut;
      p.clips.push(right);
    });
    set({ selection: { type: 'clip', id: newId } });
  },

  deleteSelected: () => {
    const { project, selection } = get();
    if (!project || !selection) return;
    get().checkpoint();
    get().update((p) => {
      if (selection.type === 'text') {
        p.texts = p.texts.filter((t) => t.id !== selection.id);
        return;
      }
      const gone = p.clips.find((c) => c.id === selection.id);
      if (!gone) return;
      const len = clipLen(gone);
      const track = p.tracks.find((t) => t.id === gone.trackId)!;
      p.clips = p.clips.filter((c) => c.id !== gone.id);
      // close the gap on the picture track so the video has no black hole
      if (track.kind === 'video') {
        for (const c of p.clips) if (c.trackId === gone.trackId && c.startMs >= gone.startMs) c.startMs = Math.max(0, Math.round(c.startMs - len));
      }
    });
    set({ selection: null });
  },

  duplicateSelected: () => {
    const { project, selection } = get();
    if (!project || !selection) return;
    get().checkpoint();
    if (selection.type === 'text') {
      const src = project.texts.find((t) => t.id === selection.id);
      if (!src) return;
      const copy = { ...src, id: uid(), startMs: src.startMs + src.durationMs };
      get().update((p) => {
        p.texts.push(copy);
      });
      set({ selection: { type: 'text', id: copy.id } });
      return;
    }
    const src = project.clips.find((c) => c.id === selection.id);
    if (!src) return;
    const copy = { ...src, id: uid(), startMs: Math.round(clipEnd(src)) };
    // push later clips on the same track to make room
    const len = clipLen(src);
    get().update((p) => {
      for (const c of p.clips) if (c.trackId === src.trackId && c.startMs >= copy.startMs) c.startMs = Math.round(c.startMs + len);
      p.clips.push(copy);
    });
    set({ selection: { type: 'clip', id: copy.id } });
  },
}));
