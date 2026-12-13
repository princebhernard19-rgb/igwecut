'use client';
import { useRef, useState } from 'react';
import { Music, Plus, Trash2, Type, Upload } from 'lucide-react';
import { useEditor } from '@/lib/store';
import { describeFile, ACCEPT } from '@/lib/media';
import { deleteAsset, putAsset } from '@/lib/db';
import type { Asset } from '@/lib/types';
import { formatTime } from '@/lib/timeline';
import { Button, IconButton } from './ui';
import { CaptionsPanel, LibraryPanel, StickersPanel, TemplatesPanel, VoicePanel } from './FeaturePanels';

export type Tab = 'media' | 'audio' | 'text' | 'stickers' | 'templates';

export function MediaPanel({ tab, onAdded }: { tab: Tab; onAdded: (a: Asset[], files: File[]) => void }) {
  const assets = useEditor((s) => s.assets);
  const { addAssetToTimeline, addText } = useEditor.getState();
  const input = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(0);
  const [over, setOver] = useState(false);

  const list = Object.values(assets).filter((a) => (tab === 'audio' ? a.kind === 'audio' : true));

  async function upload(files: FileList | File[]) {
    const all = Array.from(files);
    if (!all.length) return;
    setErrors([]);
    setBusy((n) => n + all.length);
    const done: Asset[] = [];
    const doneFiles: File[] = [];
    for (const file of all) {
      try {
        const asset = await describeFile(file);
        await putAsset(asset, file);
        done.push(asset);
        doneFiles.push(file);
      } catch (e) {
        setErrors((x) => [...x, e instanceof Error ? e.message : 'Upload failed.']);
      } finally {
        setBusy((n) => n - 1);
      }
    }
    if (done.length) onAdded(done, doneFiles);
  }

  async function remove(a: Asset) {
    const r = await deleteAsset(a.id);
    if (r === 'in-use') return setErrors([`"${a.name}" is used in a project. Remove it from the timeline first.`]);
    useEditor.setState((s) => {
      const next = { ...s.assets };
      delete next[a.id];
      return { assets: next };
    });
  }

  if (tab === 'stickers') return <StickersPanel />;
  if (tab === 'templates') return <TemplatesPanel />;

  if (tab === 'text') {
    return (
      <div className="p-4">
        <h2 className="mb-1 text-lg">Text</h2>
        <p className="mb-4 text-text-muted">Adds a title at the playhead, then opens its edit options.</p>
        <Button variant="primary" onClick={addText}><Type size={16} aria-hidden /> Add text</Button>
        <CaptionsPanel />
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-auto p-4">
      <h2 className="mb-3 text-lg">{tab === 'audio' ? 'Audio' : 'Media'}</h2>
      {tab === 'audio' && <div className="mb-6"><LibraryPanel onAdded={onAdded} /></div>}
      {tab === 'audio' && <div className="mb-6"><VoicePanel onAdded={onAdded} /></div>}
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files); }}
        className={`mb-4 grid place-items-center rounded-lg border border-dashed px-3 py-6 text-center ${over ? 'border-accent bg-surface-raised' : 'border-border-input bg-surface'}`}
      >
        <button type="button" onClick={() => input.current?.click()} className="flex min-h-11 flex-col items-center justify-center gap-1 px-2 text-sm text-text">
          <Upload size={20} aria-hidden />
          <span>Drop video, audio or images here, or browse</span>
        </button>
        <input
          ref={input}
          type="file"
          multiple
          accept={tab === 'audio' ? 'audio/*' : ACCEPT}
          className="sr-only"
          aria-label="Upload files"
          data-testid="file-input"
          onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ''; }}
        />
      </div>

      {busy > 0 && <p role="status" className="mb-2 text-sm text-text-muted">Reading {busy} file{busy > 1 ? 's' : ''}…</p>}
      {errors.length > 0 && (
        <ul role="alert" className="mb-3 space-y-1 text-sm text-danger">
          {errors.map((e, i) => <li key={i}>{e}</li>)}
        </ul>
      )}

      {list.length === 0 ? (
        <p className="text-sm text-text-muted">{tab === 'audio' ? 'No audio yet. Upload a song or a voice recording.' : 'Nothing here yet. Upload a clip to begin.'}</p>
      ) : (
        <ul className="grid min-h-0 flex-1 grid-cols-3 content-start gap-3 overflow-auto sm:grid-cols-4 lg:grid-cols-2">
          {list.map((a) => (
            <li
              key={a.id}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('text/asset-id', a.id)}
              className="group relative overflow-hidden rounded-md bg-surface-raised"
            >
              <div className="grid aspect-square place-items-center bg-black/30 text-text-muted">
                {a.thumb ? <img src={a.thumb} alt="" className="h-full w-full object-cover" /> : <Music aria-hidden />}
              </div>
              <div className="px-2 py-1">
                <p className="truncate text-xs" title={a.name}>{a.name}</p>
                <p className="text-xs text-text-muted">{a.kind} · {formatTime(a.durationMs)}</p>
              </div>
              <button
                aria-label={`Add ${a.name} to timeline`}
                onClick={() => addAssetToTimeline(a.id)}
                className="absolute right-1 top-1 grid h-10 w-10 place-items-center rounded-pill bg-accent text-on-accent focus-visible:opacity-100 lg:h-8 lg:w-8 lg:opacity-0 lg:group-hover:opacity-100"
              >
                <Plus size={18} />
              </button>
              <IconButton label={`Delete ${a.name} from library`} onClick={() => remove(a)} className="absolute left-0 top-0 bg-black/40 focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100">
                <Trash2 size={12} />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
