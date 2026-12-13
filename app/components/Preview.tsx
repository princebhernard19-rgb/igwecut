'use client';
import { useEffect, useRef } from 'react';
import { Pause, Play, SkipBack } from 'lucide-react';
import { useEditor } from '@/lib/store';
import { Player } from '@/lib/player';
import { playerRef } from '@/lib/playerRef';
import { formatTime, projectDuration } from '@/lib/timeline';
import { IconButton } from './ui';

export function Preview({ urls }: { urls: Map<string, string> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const project = useEditor((s) => s.project)!;
  const assets = useEditor((s) => s.assets);
  const time = useEditor((s) => s.time);
  const playing = useEditor((s) => s.playing);
  const duration = projectDuration(project);

  useEffect(() => {
    const p = new Player(canvas.current!);
    p.onTime = (ms) => useEditor.getState().setTime(ms);
    p.onState = (v) => useEditor.getState().setPlaying(v);
    playerRef.current = p;
    return () => {
      p.destroy();
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    playerRef.current?.setAssetUrls(urls);
  }, [urls]);

  useEffect(() => {
    playerRef.current?.setProject(project, assets);
  }, [project, assets]);

  const toggle = () => (playing ? playerRef.current?.pause() : playerRef.current?.play());
  const [rw, rh] = project.ratio.split(':').map(Number);

  return (
    <section aria-label="Preview" className="flex h-full min-h-0 flex-col items-center bg-bg">
      <div className="relative flex min-h-0 w-full flex-1 items-center justify-center p-2 sm:p-4">
        <canvas
          ref={canvas}
          aria-label={`Video preview at ${formatTime(time)}`}
          className="h-auto max-h-full w-auto max-w-full bg-black shadow-card"
          style={{ aspectRatio: `${rw} / ${rh}` }}
        />
        {duration === 0 && <p className="pointer-events-none absolute text-text-muted">Add a clip to see it here</p>}
      </div>
      <div className="flex h-[52px] w-full shrink-0 items-center justify-center gap-2 border-t border-border bg-surface px-2">
        <IconButton label="Back to start" onClick={() => playerRef.current?.seek(0)}><SkipBack size={18} /></IconButton>
        <IconButton label={playing ? 'Pause' : 'Play'} onClick={toggle} disabled={duration === 0}>
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </IconButton>
        <span className="min-w-[7.5rem] text-center font-mono text-sm text-text-muted">{formatTime(time)} / {formatTime(duration)}</span>
      </div>
    </section>
  );
}
