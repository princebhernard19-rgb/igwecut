'use client';
import { useEffect, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { useEditor } from '@/lib/store';
import { playerRef } from '@/lib/playerRef';
import { Player } from '@/lib/player';
import { Button, Field, Modal, Progress, inputClass } from './ui';

const SIZES = [
  { short: 480, label: 'Standard (480p)' },
  { short: 720, label: 'HD (720p)' },
  { short: 1080, label: 'Full HD (1080p)' },
];

type Phase = 'setup' | 'rendering' | 'done' | 'failed';

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const project = useEditor((s) => s.project)!;
  const [name, setName] = useState(project.name || 'My video');
  const [short, setShort] = useState(720);
  const [phase, setPhase] = useState<Phase>('setup');
  const [pct, setPct] = useState(0);
  const [error, setError] = useState('');
  const [file, setFile] = useState<{ url: string; name: string } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const [supported, setSupported] = useState(true);
  useEffect(() => { setSupported(Player.exportSupported()); }, []);

  async function start() {
    const player = playerRef.current;
    if (!player) return;
    abort.current = new AbortController();
    setPhase('rendering');
    setPct(0);
    try {
      const { blob, ext } = await player.exportVideo({ short, onProgress: setPct, signal: abort.current.signal });
      const safe = name.trim().replace(/[^\p{L}\p{N} ._-]/gu, '') || 'video';
      setFile({ url: URL.createObjectURL(blob), name: `${safe}.${ext}` });
      setPct(100);
      setPhase('done');
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return onClose();
      setError(e instanceof Error ? e.message : 'Export failed.');
      setPhase('failed');
    }
  }

  function close() {
    if (phase === 'rendering') abort.current?.abort();
    else onClose();
  }

  return (
    <Modal title="Export video" onClose={close} locked={phase === 'rendering'}>
      {phase === 'setup' && (
        <div className="space-y-4">
          <Field label="File name"><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Quality">
            <select className={inputClass} value={short} onChange={(e) => setShort(Number(e.target.value))}>
              {SIZES.map((s) => <option key={s.short} value={s.short}>{s.label}</option>)}
            </select>
          </Field>
          {supported ? (
            <p className="text-sm text-text-muted">Export plays your video in real time, so a 30 second video takes about 30 seconds. Keep this tab open and in front, and keep the phone awake. The file is saved as MP4 or WebM, depending on your browser.</p>
          ) : (
            <p role="alert" className="rounded-md border border-danger px-3 py-2 text-sm text-danger">
              This browser cannot export video. Editing still works here, but to export please use Chrome on Android or a computer. On iPhone, Safari export is limited on some iOS versions — try updating iOS, or a short test export first.
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button variant="primary" onClick={start} disabled={!supported}>Export</Button>
          </div>
        </div>
      )}
      {phase === 'rendering' && (
        <div>
          <p role="status" className="mb-3 text-text-muted">Rendering your video…</p>
          <Progress value={pct} />
          <div className="mt-4 flex justify-end"><Button variant="ghost" onClick={close}>Cancel export</Button></div>
        </div>
      )}
      {phase === 'done' && file && (
        <div>
          <Progress value={100} tone="success" />
          <p role="status" className="mb-4">Export finished. Your video is ready.</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Done</Button>
            <a href={file.url} download={file.name} data-testid="download" className="inline-flex min-h-11 items-center gap-2 rounded-md bg-accent px-4 font-semibold text-on-accent hover:bg-accent-hover"><Download size={16} aria-hidden /> Download</a>
          </div>
        </div>
      )}
      {phase === 'failed' && (
        <div>
          <p role="alert" className="mb-4 text-danger">{error}</p>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Close</Button><Button variant="primary" onClick={() => setPhase('setup')}>Try again</Button></div>
        </div>
      )}
    </Modal>
  );
}
