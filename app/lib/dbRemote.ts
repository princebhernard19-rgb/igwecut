/**
 * The real data layer: Supabase for accounts and project data (protected by row level
 * security), Cloudflare R2 for the video files (through short lived signed links).
 * Same function names as dbLocal.ts, so no screen changes when you switch.
 */
import type { Asset, Clip, Project, Ratio, TextItem, Track } from './types';
import { projectDuration } from './timeline';
import { StaleError } from './errors';
import { supabase } from './supabase/client';

// ---------- row shapes ----------
interface ClipRow { id: string; track_id: string; asset_id: string; start_ms: number; in_ms: number; out_ms: number; speed: number | string; volume: number | string; fade_in_ms?: number; fade_out_ms?: number; filter_key?: string | null; transition_in?: string | null; transition_ms?: number; chroma_enabled?: boolean; chroma_color?: string | null; chroma_similarity?: number; chroma_smoothness?: number; bg_remove?: boolean; brightness?: number; contrast?: number; saturation?: number; scale?: number | string; pos_x?: number | string; pos_y?: number | string; opacity?: number | string; rotation?: number | string }
interface TextRow { id: string; track_id: string; content: string; start_ms: number; duration_ms: number; style: { size?: number; color?: string; weight?: number; y?: number; x?: number; kind?: TextItem['kind']; sourceClipId?: string; anim?: TextItem['anim'] } }
interface TrackRow { id: string; kind: Track['kind']; position: number }
interface ProjectRow {
  id: string; name: string; aspect_ratio: Ratio; fps: number; revision: number; created_at: string; updated_at: string;
  tracks?: TrackRow[]; clips?: ClipRow[]; text_items?: TextRow[];
}
interface AssetRow {
  id: string; file_name: string; kind: Asset['kind']; mime_type: string; size_bytes: number; duration_ms: number | null;
  width: number | null; height: number | null; thumb: string | null; storage_path: string;
}

const toClip = (r: ClipRow): Clip => ({
  id: r.id, trackId: r.track_id, assetId: r.asset_id, startMs: r.start_ms, inMs: r.in_ms, outMs: r.out_ms, speed: Number(r.speed), volume: Number(r.volume),
  fadeInMs: r.fade_in_ms ?? 0, fadeOutMs: r.fade_out_ms ?? 0, filter: (r.filter_key ?? 'none') as Clip['filter'],
  transitionIn: (r.transition_in ?? 'none') as Clip['transitionIn'], transitionMs: r.transition_ms ?? 0,
  chromaEnabled: r.chroma_enabled ?? false, chromaColor: r.chroma_color ?? '#00b140',
  chromaSimilarity: r.chroma_similarity ?? 40, chromaSmoothness: r.chroma_smoothness ?? 10,
  bgRemove: r.bg_remove ?? false,
  brightness: r.brightness ?? 100, contrast: r.contrast ?? 100, saturation: r.saturation ?? 100,
  scale: Number(r.scale ?? 100), posX: Number(r.pos_x ?? 50), posY: Number(r.pos_y ?? 50),
  opacity: Number(r.opacity ?? 100), rotation: Number(r.rotation ?? 0),
});
const toText = (r: TextRow): TextItem => ({
  id: r.id, trackId: r.track_id, content: r.content, startMs: r.start_ms, durationMs: r.duration_ms,
  size: r.style?.size ?? 96, color: r.style?.color ?? '#ffffff', weight: r.style?.weight ?? 700, y: r.style?.y ?? 50,
  x: r.style?.x ?? 50, kind: r.style?.kind ?? 'text', sourceClipId: r.style?.sourceClipId, anim: r.style?.anim ?? 'none',
});
const toProject = (r: ProjectRow): Project => ({
  id: r.id, name: r.name, ratio: r.aspect_ratio, fps: r.fps, revision: r.revision, createdAt: r.created_at, updatedAt: r.updated_at,
  tracks: (r.tracks ?? []).map((t) => ({ id: t.id, kind: t.kind, position: t.position })),
  clips: (r.clips ?? []).map(toClip),
  texts: (r.text_items ?? []).map(toText),
});
const toAsset = (r: AssetRow): Asset => ({
  id: r.id, name: r.file_name, kind: r.kind, mime: r.mime_type, size: r.size_bytes,
  durationMs: r.duration_ms ?? 0, width: r.width ?? 0, height: r.height ?? 0, thumb: r.thumb ?? undefined,
});

function fail(message: string, error: { message?: string } | null): never {
  throw new Error(error?.message ? `${message} (${error.message})` : message);
}

// ---------- session ----------
export async function getUser(): Promise<{ email: string } | null> {
  const { data } = await supabase().auth.getUser();
  return data.user ? { email: data.user.email ?? '' } : null;
}

export async function sendSignInLink(email: string): Promise<'signed-in' | 'link-sent'> {
  const { error } = await supabase().auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${window.location.origin}/auth/callback`, shouldCreateUser: true },
  });
  if (error) fail('Could not send the sign in link. Wait a minute and try again.', error);
  return 'link-sent';
}

export async function signOut() {
  await supabase().auth.signOut();
}

export async function deleteAccount() {
  const res = await fetch('/api/account', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: 'DELETE' }) });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'Could not delete the account.');
  await supabase().auth.signOut();
}

// ---------- projects ----------
/** The revision each project had when this tab last loaded or saved it. Used to catch saves from other tabs. */
const revisions = new Map<string, number>();
/** One save at a time per project, so two quick edits cannot race each other. */
const queue = new Map<string, Promise<unknown>>();

export async function listProjects(): Promise<Project[]> {
  const { data, error } = await supabase()
    .from('projects')
    .select('id,name,aspect_ratio,fps,revision,created_at,updated_at,clips(id,track_id,asset_id,start_ms,in_ms,out_ms,speed,volume,fade_in_ms,fade_out_ms,filter_key,transition_in,transition_ms,chroma_enabled,chroma_color,chroma_similarity,chroma_smoothness,bg_remove,brightness,contrast,saturation,scale,pos_x,pos_y,opacity,rotation)')
    .order('updated_at', { ascending: false });
  if (error) fail('Could not load your projects.', error);
  return (data as unknown as ProjectRow[]).map(toProject);
}

export async function getProject(id: string): Promise<Project | null> {
  const { data, error } = await supabase()
    .from('projects')
    .select('*, tracks(*), clips(*), text_items(*)')
    .eq('id', id)
    .maybeSingle();
  if (error) fail('Could not open the project.', error);
  if (!data) return null;
  const project = toProject(data as unknown as ProjectRow);
  revisions.set(project.id, project.revision);
  return project;
}

export async function createProject(name = 'Untitled project'): Promise<Project> {
  const { data, error } = await supabase().rpc('create_project', { project_name: name });
  if (error) fail('Could not create the project.', error);
  const project = await getProject(data as string);
  if (!project) throw new Error('Could not create the project.');
  return project;
}

export function saveProject(project: Project): Promise<Project> {
  const run = async (): Promise<Project> => {
    const expected = revisions.get(project.id) ?? project.revision;
    const payload = { ...project, durationMs: Math.round(projectDuration(project)) };
    const { data, error } = await supabase().rpc('save_project', { p: payload, expected });
    if (error) {
      if (error.code === '40001' || error.message?.includes('stale_revision')) throw new StaleError();
      fail('Could not save your changes.', error);
    }
    revisions.set(project.id, data as number);
    return { ...project, revision: data as number };
  };
  const previous = queue.get(project.id) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(run);
  queue.set(project.id, next);
  return next;
}

export async function deleteProject(id: string) {
  const { error } = await supabase().from('projects').delete().eq('id', id);
  if (error) fail('Could not delete the project.', error);
  revisions.delete(id);
}

// ---------- assets ----------
export async function listAssets(): Promise<Asset[]> {
  const { data, error } = await supabase().from('media_assets').select('*').eq('status', 'ready').order('created_at', { ascending: false });
  if (error) fail('Could not load your library.', error);
  return (data as unknown as AssetRow[]).map(toAsset);
}

async function api<T>(path: string, init: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json' } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? 'Something went wrong. Try again.');
  return body as T;
}

export async function putAsset(asset: Asset, file: Blob): Promise<void> {
  const { data: auth } = await supabase().auth.getUser();
  if (!auth.user) throw new Error('Please sign in again.');
  const { key, url } = await api<{ key: string; url: string }>('/api/media/upload-url', {
    method: 'POST',
    body: JSON.stringify({ assetId: asset.id, fileName: asset.name, mime: asset.mime, size: asset.size }),
  });
  const put = await fetch(url, { method: 'PUT', headers: { 'Content-Type': asset.mime }, body: file });
  if (!put.ok) throw new Error('The upload did not finish. Check your connection and try again.');

  const { error } = await supabase().from('media_assets').insert({
    id: asset.id, user_id: auth.user.id, kind: asset.kind, file_name: asset.name, storage_path: key, mime_type: asset.mime,
    size_bytes: asset.size, duration_ms: asset.durationMs, width: asset.width || null, height: asset.height || null,
    has_audio: asset.kind !== 'image', status: 'ready', thumb: asset.thumb ?? null,
  });
  if (error) {
    await api('/api/media/url', { method: 'DELETE', body: JSON.stringify({ key }) }).catch(() => undefined);
    fail('Could not save the file to your library.', error);
  }
}

export async function getAssetBlob(id: string): Promise<Blob | null> {
  const { data, error } = await supabase().from('media_assets').select('storage_path').eq('id', id).maybeSingle();
  if (error || !data) return null;
  const { url } = await api<{ url: string }>('/api/media/url', { method: 'POST', body: JSON.stringify({ key: data.storage_path }) });
  // Fetched into a blob so the video is same origin. A cross origin video would block recording and silence the audio.
  const res = await fetch(url);
  return res.ok ? res.blob() : null;
}

export async function deleteAsset(id: string): Promise<'ok' | 'in-use'> {
  const { data } = await supabase().from('media_assets').select('storage_path').eq('id', id).maybeSingle();
  const { error } = await supabase().from('media_assets').delete().eq('id', id);
  if (error) {
    // 23001 is "restrict violation", 23503 is a foreign key violation. Both mean a clip still uses this file.
    if (error.code === '23001' || error.code === '23503') return 'in-use';
    fail('Could not delete the file.', error);
  }
  if (data?.storage_path) await api('/api/media/url', { method: 'DELETE', body: JSON.stringify({ key: data.storage_path }) }).catch(() => undefined);
  return 'ok';
}
