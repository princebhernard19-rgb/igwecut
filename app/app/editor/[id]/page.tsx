'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, LayoutTemplate, Music, Redo2, Scissors, SlidersHorizontal, Smile, Type, Undo2, Video, X } from 'lucide-react';
import { useEditor } from '@/lib/store';
import { getAssetBlob, getProject, getUser, listAssets, saveProject } from '@/lib/db';
import { StaleError } from '@/lib/errors';
import { playerRef } from '@/lib/playerRef';
import type { Asset } from '@/lib/types';
import { Button, IconButton } from '@/components/ui';
import { MediaPanel, type Tab } from '@/components/MediaPanel';
import { Preview } from '@/components/Preview';
import { Timeline } from '@/components/Timeline';
import { Properties } from '@/components/Properties';
import { ExportDialog } from '@/components/ExportDialog';

const TABS: { id: Tab; label: string; icon: typeof Video }[] = [
  { id: 'media', label: 'Media', icon: Video },
  { id: 'audio', label: 'Audio', icon: Music },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'stickers', label: 'Stickers', icon: Smile },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate },
];

export default function EditorPage() {
  const params = useParams<{ id: string }>();
  const id = typeof window !== 'undefined'
    ? decodeURIComponent(window.location.pathname.split('/').filter(Boolean).pop() ?? params.id)
    : params.id;
  const router = useRouter();
  const project = useEditor((s) => s.project);
  const canUndo = useEditor((s) => s.past.length > 0);
  const canRedo = useEditor((s) => s.future.length > 0);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [tab, setTab] = useState<Tab>('media');
  const [panelOpen, setPanelOpen] = useState(false); // mobile bottom sheet; desktop panel is always shown
  const [propsOpen, setPropsOpen] = useState(false); // mobile properties sheet
  const selection = useEditor((s) => s.selection);
  const pointerDown = useRef(false);

  // On phones, selecting something (adding a clip/text/sticker) opens its
  // properties sheet — but not while a finger is down dragging on the
  // timeline; then an "Edit" button appears instead.
  useEffect(() => {
    const down = () => { pointerDown.current = true; };
    const up = () => { pointerDown.current = false; };
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);
  useEffect(() => {
    if (selection && !pointerDown.current && window.innerWidth < 1024) setPropsOpen(true);
    if (!selection) setPropsOpen(false);
  }, [selection]);
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  const [exporting, setExporting] = useState(false);
  const [saveProblem, setSaveProblem] = useState<'' | 'conflict' | 'failed'>('');
  const urlRef = useRef(urls);
  urlRef.current = urls;

  // load project, library and file URLs
  useEffect(() => {
    (async () => {
      if (!(await getUser())) return router.replace('/signin');
      const p = await getProject(id).catch(() => null);
      if (!p) return setState('missing');
      const assets = await listAssets();
      useEditor.getState().load(p, assets);
      const map = new Map<string, string>();
      for (const a of assets) {
        const blob = await getAssetBlob(a.id);
        if (blob) map.set(a.id, URL.createObjectURL(blob));
      }
      setUrls(map);
      setState('ready');
    })();
    return () => urlRef.current.forEach((u) => URL.revokeObjectURL(u));
  }, [id, router]);

  const onAdded = useCallback((added: Asset[], files: File[]) => {
    useEditor.getState().addAssets(added);
    setUrls((prev) => {
      const next = new Map(prev);
      added.forEach((a, i) => next.set(a.id, URL.createObjectURL(files[i])));
      return next;
    });
  }, []);

  // autosave, debounced
  useEffect(() => {
    if (state !== 'ready') return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const unsub = useEditor.subscribe((s, prev) => {
      if (s.project && s.project !== prev.project) {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (!s.project || stopped) return;
          saveProject(s.project)
            .then(() => setSaveProblem(''))
            .catch((e) => {
              if (e instanceof StaleError) stopped = true;
              setSaveProblem(e instanceof StaleError ? 'conflict' : 'failed');
            });
        }, 600);
      }
    });
    return () => {
      unsub();
      clearTimeout(timer);
      const p = useEditor.getState().project;
      if (p && !stopped) saveProject(p).catch(() => undefined);
    };
  }, [state]);

  // keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable]')) return;
      const s = useEditor.getState();
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? s.redo() : s.undo(); return; }
      if (mod) return;
      const pl = playerRef.current;
      if (e.key === ' ' && el.tagName !== 'BUTTON') { e.preventDefault(); pl?.playing ? pl.pause() : pl?.play(); }
      else if (e.key.toLowerCase() === 's') s.splitAtPlayhead();
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); s.deleteSelected(); }
      else if (e.key === 'ArrowLeft' && pl) pl.seek(pl.time - (e.shiftKey ? 1000 : 1000 / 30));
      else if (e.key === 'ArrowRight' && pl) pl.seek(pl.time + (e.shiftKey ? 1000 : 1000 / 30));
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (state === 'missing') {
    return (
      <main className="grid min-h-screen place-items-center px-4 text-center">
        <div>
          <p className="mb-4 text-lg">That project could not be found.</p>
          <Button variant="primary" onClick={() => router.push('/')}>Back to projects</Button>
        </div>
      </main>
    );
  }
  if (state === 'loading' || !project) {
    return <main className="grid min-h-screen place-items-center text-text-muted" aria-busy="true">Opening your project…</main>;
  }

  const hasContent = project.clips.length + project.texts.length > 0;

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden">
      <header className="flex h-12 shrink-0 items-center gap-1 border-b border-border bg-surface px-2 sm:gap-3 sm:px-3">
        <IconButton label="Back to projects" onClick={() => router.push('/')}><ArrowLeft size={18} /></IconButton>
        <span className="min-w-0 flex-1 truncate font-semibold lg:max-w-[240px] lg:flex-none">{project.name}</span>
        <div className="flex items-center">
          <IconButton label="Undo" onClick={() => useEditor.getState().undo()} disabled={!canUndo}><Undo2 size={18} /></IconButton>
          <IconButton label="Redo" onClick={() => useEditor.getState().redo()} disabled={!canRedo}><Redo2 size={18} /></IconButton>
          <IconButton label="Split at playhead (S)" onClick={() => useEditor.getState().splitAtPlayhead()} disabled={!hasContent}><Scissors size={18} /></IconButton>
        </div>
        <h1 className="sr-only">Video editor</h1>
        <Button className="ml-auto shrink-0" variant="primary" onClick={() => setExporting(true)} disabled={!hasContent}>Export</Button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[72px_320px_minmax(0,1fr)_300px] lg:grid-rows-[minmax(0,1fr)_minmax(220px,34vh)]">
        <main className="relative order-1 h-[40dvh] shrink-0 lg:order-none lg:col-start-3 lg:row-start-1 lg:h-auto lg:min-h-0"><Preview urls={urls} /></main>

        <div className="order-2 min-h-[176px] flex-1 lg:order-none lg:col-span-4 lg:row-start-2 lg:min-h-0">
          <Timeline />
        </div>

        <aside
          aria-label="Tool panel"
          className={`${panelOpen ? 'block max-h-[38dvh]' : 'hidden'} order-3 shrink-0 overflow-auto overscroll-contain border-t border-border bg-surface lg:order-none lg:col-start-2 lg:row-start-1 lg:block lg:max-h-none lg:min-h-0 lg:border-r lg:border-t-0`}
        >
          <MediaPanel tab={tab} onAdded={onAdded} />
        </aside>

        <nav aria-label="Tools" className="order-4 shrink-0 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:order-none lg:col-start-1 lg:row-start-1 lg:border-r lg:border-t-0 lg:py-2">
          <div role="tablist" aria-orientation="vertical" className="flex flex-row items-stretch lg:flex-col lg:gap-1">
          {TABS.map(({ id: t, label, icon: Icon }) => (
            <button
              key={t}
              role="tab"
              aria-selected={tab === t}
              onClick={() => {
                if (tab === t) setPanelOpen((o) => !o);
                else { setTab(t); setPanelOpen(true); }
              }}
              className={`flex min-h-[56px] flex-1 flex-col items-center justify-center gap-1 py-2 text-xs lg:mx-1 lg:min-h-0 lg:flex-none lg:rounded-md ${tab === t ? 'bg-surface-raised text-text' : 'text-text-muted hover:bg-surface-raised'}`}
            >
              <Icon size={20} aria-hidden />
              {label}
            </button>
          ))}
          </div>
        </nav>

        {propsOpen && (
          <button type="button" aria-label="Dismiss edit options" onClick={() => setPropsOpen(false)} className="fixed inset-0 z-30 bg-black/40 lg:hidden" />
        )}
        <aside
          aria-label="Properties"
          className={`${propsOpen ? 'fixed inset-x-0 bottom-0 z-40 block max-h-[74dvh] rounded-t-2xl shadow-pop' : 'hidden'} overflow-auto overscroll-contain border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:static lg:order-none lg:col-start-4 lg:row-start-1 lg:block lg:max-h-none lg:min-h-0 lg:rounded-none lg:border-l lg:border-t-0 lg:pb-0 lg:shadow-none`}
        >
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface px-4 py-2 lg:hidden">
            <span className="font-semibold">Edit</span>
            <IconButton label="Close properties" onClick={() => setPropsOpen(false)}><X size={20} /></IconButton>
          </div>
          <Properties />
        </aside>
      </div>

      {selection && !propsOpen && (
        <Button
          variant="primary"
          onClick={() => setPropsOpen(true)}
          className="fixed bottom-[calc(72px+env(safe-area-inset-bottom))] right-3 z-30 shadow-pop lg:hidden"
        >
          <SlidersHorizontal size={16} aria-hidden /> Edit
        </Button>
      )}
      {saveProblem && (
        <div role="alert" className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-md border border-danger bg-surface-raised px-4 py-3 shadow-pop">
          <span>
            {saveProblem === 'conflict'
              ? 'This project was saved in another tab or device. Reload to get the latest version before you edit more.'
              : 'Your last change could not be saved. Check your connection. It will try again on your next edit.'}
          </span>
          {saveProblem === 'conflict' && <Button size="sm" variant="primary" onClick={() => location.reload()}>Reload</Button>}
        </div>
      )}
      {exporting && <ExportDialog onClose={() => setExporting(false)} />}
    </div>
  );
}
