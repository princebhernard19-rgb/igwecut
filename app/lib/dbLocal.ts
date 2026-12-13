/**
 * Local data layer used during the public beta. Everything lives in the
 * browser: project JSON in localStorage, uploaded files in IndexedDB. The
 * function signatures match the remote backend (Supabase plus Cloudflare R2,
 * see backend.md), which will be integrated upon successful beta testing, so
 * screens do not change when cloud sync is switched on.
 */
import type { Asset, Project, Track } from './types';
import { uid } from './timeline';

const PROJECTS_KEY = 'igwecut.projects';
const ASSETS_KEY = 'igwecut.assets';
const USER_KEY = 'igwecut.user';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the editor keeps working in memory */
  }
}

// ---------- session ----------
export async function getUser(): Promise<{ email: string } | null> {
  return read(USER_KEY, null);
}
/** Local mode has no email step, so it signs in straight away. */
export async function sendSignInLink(email: string): Promise<'signed-in' | 'link-sent'> {
  write(USER_KEY, { email });
  return 'signed-in';
}
export async function signOut() {
  localStorage.removeItem(USER_KEY);
}
export async function deleteAccount() {
  [USER_KEY, PROJECTS_KEY, ASSETS_KEY].forEach((k) => localStorage.removeItem(k));
  indexedDB.deleteDatabase('igwecut');
}

// ---------- projects ----------
export async function listProjects(): Promise<Project[]> {
  const all = read<Project[]>(PROJECTS_KEY, []);
  return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getProject(id: string): Promise<Project | null> {
  return read<Project[]>(PROJECTS_KEY, []).find((p) => p.id === id) ?? null;
}

export async function createProject(name = 'Untitled project'): Promise<Project> {
  const now = new Date().toISOString();
  const tracks: Track[] = [
    { id: uid(), kind: 'audio', position: 0 },
    { id: uid(), kind: 'video', position: 1 },
    { id: uid(), kind: 'text', position: 2 },
  ];
  const project: Project = { id: uid(), name, ratio: '9:16', fps: 30, tracks, clips: [], texts: [], revision: 0, createdAt: now, updatedAt: now };
  write(PROJECTS_KEY, [project, ...read<Project[]>(PROJECTS_KEY, [])]);
  return project;
}

export async function saveProject(project: Project): Promise<Project> {
  const all = read<Project[]>(PROJECTS_KEY, []);
  const next = { ...project, revision: project.revision + 1, updatedAt: new Date().toISOString() };
  const i = all.findIndex((p) => p.id === project.id);
  if (i >= 0) all[i] = next;
  else all.unshift(next);
  write(PROJECTS_KEY, all);
  return next;
}

export async function deleteProject(id: string) {
  write(PROJECTS_KEY, read<Project[]>(PROJECTS_KEY, []).filter((p) => p.id !== id));
}

// ---------- assets (metadata in localStorage, file bytes in IndexedDB) ----------
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('igwecut', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('blobs');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listAssets(): Promise<Asset[]> {
  return read<Asset[]>(ASSETS_KEY, []);
}

export async function putAsset(asset: Asset, file: Blob): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('blobs', 'readwrite');
    tx.objectStore('blobs').put(file, asset.id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  write(ASSETS_KEY, [asset, ...read<Asset[]>(ASSETS_KEY, [])]);
}

export async function getAssetBlob(id: string): Promise<Blob | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = db.transaction('blobs').objectStore('blobs').get(id);
    req.onsuccess = () => resolve((req.result as Blob) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteAsset(id: string): Promise<'ok' | 'in-use'> {
  const used = read<Project[]>(PROJECTS_KEY, []).some((p) => p.clips.some((c) => c.assetId === id));
  if (used) return 'in-use';
  const db = await openDb();
  await new Promise<void>((resolve) => {
    const tx = db.transaction('blobs', 'readwrite');
    tx.objectStore('blobs').delete(id);
    tx.oncomplete = () => resolve();
  });
  write(ASSETS_KEY, read<Asset[]>(ASSETS_KEY, []).filter((a) => a.id !== id));
  return 'ok';
}
