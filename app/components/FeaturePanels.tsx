'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Captions, Library, Mic, Pause, Play, Plus, Search, Sparkles, Square, Volume2 } from 'lucide-react';
import { downloadLibraryItem, libraryKeys, searchLibrary, type LibraryItem } from '@/lib/library';
import { useEditor } from '@/lib/store';
import { describeFile } from '@/lib/media';
import { getAssetBlob, putAsset } from '@/lib/db';
import { synthesizeSpeech, transcribeClip } from '@/lib/ai';
import { formatTime } from '@/lib/timeline';
import { TEMPLATES } from '@/lib/templates';
import type { Asset } from '@/lib/types';
import { Button, Field, inputClass } from './ui';

type OnAdded = (assets: Asset[], files: File[]) => void;

async function saveAndPlace(file: File, onAdded: OnAdded, atMs: number) {
  const asset = await describeFile(file);
  await putAsset(asset, file);
  onAdded([asset], [file]);
  useEditor.getState().addAssetToTimeline(asset.id, atMs);
  return asset;
}

function Status({ error, status }: { error: string; status: string }) {
  return (
    <>
      {status && <p role="status" className="mt-3 text-sm text-text-muted">{status}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
    </>
  );
}

export function CaptionsPanel() {
  const project = useEditor((s) => s.project)!;
  const assets = useEditor((s) => s.assets);
  const selection = useEditor((s) => s.selection);
  const clips = useMemo(
    () => project.clips.filter((clip) => assets[clip.assetId] && assets[clip.assetId].kind !== 'image')
      .sort((a, b) => a.startMs - b.startMs),
    [project.clips, assets],
  );
  const [clipId, setClipId] = useState('');
  const [replace, setReplace] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (selection?.type === 'clip' && clips.some((clip) => clip.id === selection.id)) setClipId(selection.id);
    else if (!clips.some((clip) => clip.id === clipId)) setClipId(clips[0]?.id ?? '');
  }, [selection, clips, clipId]);

  async function generate() {
    const clip = clips.find((item) => item.id === clipId);
    if (!clip) return;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const blob = await getAssetBlob(clip.assetId);
      if (!blob) throw new Error('That clip file could not be found in this browser.');
      const chunks = await transcribeClip(blob, clip, setStatus);
      if (chunks.length === 0) throw new Error('No speech was found in that clip. Check the clip has clear talking.');
      const count = useEditor.getState().addCaptions(
        chunks.map((chunk) => ({
          content: chunk.text,
          startMs: Math.round(clip.startMs + chunk.startMs / clip.speed),
          durationMs: Math.max(600, Math.round((chunk.endMs - chunk.startMs) / clip.speed)),
          size: 54,
          color: '#ffffff',
          weight: 700,
          y: 86,
          x: 50,
          sourceClipId: clip.id,
        })),
        replace ? clip.id : undefined,
      );
      setStatus(`Done. ${count} caption${count === 1 ? '' : 's'} added on the text track. Select one to fix any words.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Captions could not be made. Check your connection and try again.');
      setStatus('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 border-t border-border pt-5" aria-labelledby="auto-captions-heading">
      <h3 id="auto-captions-heading" className="mb-1 flex items-center gap-2 text-base font-semibold">
        <Captions size={18} aria-hidden /> Auto captions
      </h3>
      <p className="mb-4 text-sm text-text-muted">
        Free English captions from a clip&apos;s speech. The model runs in your browser; first use downloads about 40 MB once.
      </p>
      {clips.length === 0 ? (
        <p className="text-sm text-text-muted">Add a video or audio clip to the timeline first.</p>
      ) : (
        <div className="space-y-3">
          <Field label="Clip to caption">
            <select className={inputClass} value={clipId} onChange={(e) => setClipId(e.target.value)}>
              {clips.map((clip) => (
                <option key={clip.id} value={clip.id}>
                  {assets[clip.assetId]?.name ?? 'Clip'} · {formatTime(clip.startMs)}
                </option>
              ))}
            </select>
          </Field>
          <label className="flex items-center gap-2 text-sm text-text-muted">
            <input type="checkbox" className="h-5 w-5 shrink-0" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
            Replace captions already made from this clip
          </label>
          <Button variant="primary" onClick={generate} loading={busy} disabled={!clipId}>
            <Sparkles size={16} aria-hidden /> {busy ? 'Making captions…' : 'Make captions'}
          </Button>
        </div>
      )}
      <Status error={error} status={status} />
    </section>
  );
}

export function VoicePanel({ onAdded }: { onAdded: OnAdded }) {
  const time = useEditor((s) => s.time);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [speechText, setSpeechText] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const playheadAtStart = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
    stream.current?.getTracks().forEach((track) => track.stop());
  }, []);

  async function startRecording() {
    setError('');
    setStatus('');
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('This browser cannot record from a microphone. Use Chrome or Edge.');
      }
      const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = mediaStream;
      chunks.current = [];
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type));
      const rec = new MediaRecorder(mediaStream, mime ? { mimeType: mime } : undefined);
      recorder.current = rec;
      playheadAtStart.current = useEditor.getState().time;
      rec.ondataavailable = (event) => {
        if (event.data.size) chunks.current.push(event.data);
      };
      rec.onstop = async () => {
        if (timer.current) clearInterval(timer.current);
        stream.current?.getTracks().forEach((track) => track.stop());
        setRecording(false);
        const type = rec.mimeType || 'audio/webm';
        const ext = type.includes('mp4') ? 'm4a' : 'webm';
        const file = new File(chunks.current, `Voiceover ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.${ext}`, { type });
        if (file.size === 0) {
          setError('Nothing was recorded. Check your microphone and try again.');
          return;
        }
        setBusy(true);
        try {
          await saveAndPlace(file, onAdded, playheadAtStart.current);
          setStatus('Voiceover added at the playhead.');
        } catch (e) {
          setError(e instanceof Error ? e.message : 'The voiceover could not be saved.');
        } finally {
          setBusy(false);
        }
      };
      startedAt.current = Date.now();
      setSeconds(0);
      timer.current = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt.current) / 1000)), 250);
      rec.start();
      setRecording(true);
      setStatus('Recording… speak now, then press Stop.');
    } catch (e) {
      setError(
        e instanceof DOMException && e.name === 'NotAllowedError'
          ? 'Microphone access was blocked. Allow it in the browser address bar, then try again.'
          : e instanceof Error ? e.message : 'The microphone could not be started.',
      );
    }
  }

  async function makeSpeech() {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const file = await synthesizeSpeech(speechText, setStatus);
      await saveAndPlace(file, onAdded, useEditor.getState().time);
      setStatus('Speech added at the playhead. It is a normal audio clip, so you can trim or move it.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Speech could not be made. Check your connection and try again.');
      setStatus('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-7">
      <section aria-labelledby="voiceover-heading">
        <h3 id="voiceover-heading" className="mb-1 flex items-center gap-2 text-base font-semibold">
          <Mic size={18} aria-hidden /> Voiceover
        </h3>
        <p className="mb-3 text-sm text-text-muted">Record your voice. It lands on the timeline at the playhead ({formatTime(time)}).</p>
        {recording ? (
          <Button variant="danger" onClick={() => recorder.current?.stop()}>
            <Square size={16} aria-hidden /> Stop · {seconds}s
          </Button>
        ) : (
          <Button variant="primary" onClick={startRecording} loading={busy}>
            <Mic size={16} aria-hidden /> Record voiceover
          </Button>
        )}
      </section>

      <section aria-labelledby="speech-heading" className="border-t border-border pt-5">
        <h3 id="speech-heading" className="mb-1 flex items-center gap-2 text-base font-semibold">
          <Volume2 size={18} aria-hidden /> Text to speech
        </h3>
        <p className="mb-3 text-sm text-text-muted">
          Type words and IgweCut speaks them into an audio clip. Free, in your browser; first use downloads the voice (about 110 MB, best on Wi-Fi) once.
        </p>
        <Field label="Words to speak">
          <textarea
            className={`${inputClass} h-24 py-2`}
            value={speechText}
            maxLength={1200}
            onChange={(e) => setSpeechText(e.target.value)}
            placeholder="Welcome to my video. Today we are going to…"
          />
        </Field>
        <Button className="mt-3" variant="primary" onClick={makeSpeech} loading={busy || recording} disabled={!speechText.trim()}>
          <Volume2 size={16} aria-hidden /> {busy ? 'Working…' : 'Speak and add at playhead'}
        </Button>
      </section>
      <Status error={error} status={status} />
    </div>
  );
}

const STICKERS = ['⭐', '❤️', '🔥', '👍', '🎉', '💯', '✨', '📌', '▶️', '⏰', '💡', '✅', '❌', '➡️', '⬆️', '👇', '😂', '😮', '🙏', '👏', '🏆', '💰', '📍', '🔔'];
const BADGES = ['NEW', 'WOW!', 'TOP TIP', 'WATCH THIS', 'PART 1', 'PART 2', 'LIVE', 'SALE', 'THANK YOU', 'SUBSCRIBE'];

export function StickersPanel() {
  const addSticker = useEditor.getState().addSticker;
  return (
    <div className="p-4">
      <h2 className="mb-1 text-lg">Stickers</h2>
      <p className="mb-4 text-sm text-text-muted">Tap one to add it at the playhead. Move, resize and retime it like text.</p>
      <div className="grid grid-cols-6 gap-2 sm:grid-cols-8 lg:grid-cols-4" role="group" aria-label="Emoji stickers">
        {STICKERS.map((sticker) => (
          <button
            key={sticker}
            type="button"
            aria-label={`Add ${sticker} sticker`}
            onClick={() => addSticker(sticker)}
            className="grid aspect-square min-h-11 place-items-center rounded-md bg-surface-raised text-2xl sm:text-3xl hover:outline hover:outline-2 hover:outline-focus-ring"
          >
            {sticker}
          </button>
        ))}
      </div>
      <h3 className="mb-2 mt-6 text-sm font-semibold text-text-muted">Badges</h3>
      <div className="flex flex-wrap gap-2">
        {BADGES.map((badge) => (
          <Button key={badge} size="sm" onClick={() => addSticker(badge)}>{badge}</Button>
        ))}
      </div>
    </div>
  );
}

export function TemplatesPanel() {
  const applyTemplate = useEditor((s) => s.applyTemplate);
  const [applied, setApplied] = useState('');
  return (
    <div className="p-4">
      <h2 className="mb-1 text-lg">Templates</h2>
      <p className="mb-4 text-text-muted">One click sets the shape and adds styled text from the start of the timeline. Everything stays editable, and one undo removes it.</p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        {TEMPLATES.map((t) => (
          <li key={t.id} className="rounded-lg border border-border bg-surface p-3">
            <p className="font-semibold">{t.name} <span className="ml-1 text-xs font-normal text-text-muted">{t.ratio}</span></p>
            <p className="mb-2 text-sm text-text-muted">{t.blurb}</p>
            <Button size="sm" variant="primary" onClick={() => { applyTemplate(t.id); setApplied(t.name); }}>Use {t.name} template</Button>
          </li>
        ))}
      </ul>
      {applied && <p role="status" className="mt-3 text-sm text-text-muted">{applied} applied. Tap any text on the timeline to make it yours.</p>}
    </div>
  );
}

const MUSIC_CHIPS = ['afrobeats', 'chill', 'hype', 'corporate', 'happy', 'cinematic'];
const SOUND_CHIPS = ['whoosh', 'pop', 'applause', 'notification', 'comedy'];

export function LibraryPanel({ onAdded }: { onAdded: OnAdded }) {
  const [kind, setKind] = useState<'music' | 'sounds'>('music');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState('');
  const [playing, setPlaying] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const audio = useRef<HTMLAudioElement | null>(null);
  const keys = libraryKeys();
  const configured = Boolean(keys.freesound || keys.pixabay);

  useEffect(() => () => { audio.current?.pause(); }, []);

  async function search(q: string, k: 'music' | 'sounds' = kind) {
    const term = q.trim();
    if (!term) return;
    setBusy(true); setError(''); setStatus('');
    try {
      const { items: found, note } = await searchLibrary(term, k);
      setItems(found);
      setStatus(note ?? (found.length ? '' : 'Nothing found. Try another word.'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Search failed. Check your connection.');
    } finally { setBusy(false); }
  }

  function togglePreview(item: LibraryItem) {
    if (playing === item.id) { audio.current?.pause(); setPlaying(''); return; }
    audio.current?.pause();
    const el = new Audio(item.audioUrl);
    audio.current = el;
    el.onended = () => setPlaying('');
    el.play().then(() => setPlaying(item.id)).catch(() => setError('Preview could not play.'));
  }

  async function add(item: LibraryItem) {
    setAdding(item.id); setError(''); setStatus('');
    try {
      const file = await downloadLibraryItem(item);
      await saveAndPlace(file, onAdded, useEditor.getState().time);
      setStatus(`"${item.title}" added at the playhead. ${item.licence}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That track could not be added.');
    } finally { setAdding(''); }
  }

  return (
    <section aria-labelledby="library-heading">
      <h3 id="library-heading" className="mb-1 flex items-center gap-2 text-base font-semibold">
        <Library size={18} aria-hidden /> Music &amp; sounds library
      </h3>
      <p className="mb-3 text-sm text-text-muted">Free licensed tracks and effects. Preview, then add at the playhead.</p>
      {!configured ? (
        <p role="status" className="rounded-md border border-border bg-surface p-3 text-sm text-text-muted">
          The library keys are not configured yet, so search is switched off. Uploads, voiceover and text to speech still work.
        </p>
      ) : (
        <>
          <div className="mb-3 flex gap-2" role="tablist" aria-label="Library type">
            {(['music', 'sounds'] as const).map((k) => (
              <Button key={k} size="sm" variant={kind === k ? 'primary' : 'secondary'} aria-pressed={kind === k}
                onClick={() => { setKind(k); setItems([]); }}>
                {k === 'music' ? 'Music' : 'Sounds'}
              </Button>
            ))}
          </div>
          <form className="mb-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); search(query); }}>
            <input className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)}
              placeholder={kind === 'music' ? 'Search music, e.g. afrobeats' : 'Search sounds, e.g. whoosh'}
              aria-label="Search the library" />
            <Button type="submit" variant="primary" loading={busy} aria-label="Search">
              <Search size={16} aria-hidden /> {busy ? 'Searching…' : 'Search'}
            </Button>
          </form>
          <div className="mb-3 flex flex-wrap gap-2">
            {(kind === 'music' ? MUSIC_CHIPS : SOUND_CHIPS).map((chip) => (
              <button key={chip} type="button" onClick={() => { setQuery(chip); search(chip); }}
                className="min-h-9 rounded-pill border border-border bg-surface px-3 text-sm text-text hover:border-border-input">
                {chip}
              </button>
            ))}
          </div>
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.id} className="rounded-md border border-border bg-surface p-3">
                <p className="truncate text-sm font-semibold" title={item.title}>{item.title}</p>
                <p className="text-xs text-text-muted">{formatTime(item.durationMs)} · {item.source} · {item.licence}</p>
                <div className="mt-2 flex gap-2">
                  <Button size="sm" onClick={() => togglePreview(item)} aria-label={`${playing === item.id ? 'Pause' : 'Preview'} ${item.title}`}>
                    {playing === item.id ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
                    {playing === item.id ? 'Pause' : 'Preview'}
                  </Button>
                  <Button size="sm" variant="primary" loading={adding === item.id} onClick={() => add(item)}
                    aria-label={`Add ${item.title} to timeline`}>
                    <Plus size={14} aria-hidden /> {adding === item.id ? 'Adding…' : 'Add'}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <Status error={error} status={status} />
    </section>
  );
}
