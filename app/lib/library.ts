// Music & sound-effects library (Pixabay + Freesound).
//
// Reality check, verified Dec 2026: Pixabay's public API covers images and
// videos only. There is no official Pixabay music/audio endpoint, and we do
// not scrape their website. So the Music tab tries the Pixabay API first
// (ready if/when they ship audio), and otherwise falls back to Freesound,
// which has a real API, music loops and effects, all Creative Commons.
// Freesound preview MP3s are used for preview and for adding to the timeline
// (good quality, direct files, no OAuth needed with an API token).

export interface LibraryItem {
  id: string;
  title: string;
  durationMs: number;
  licence: string;
  source: 'Freesound' | 'Pixabay';
  audioUrl: string;
  pageUrl?: string;
}

export interface LibraryKeys {
  pixabay?: string;
  freesound?: string;
}

export function libraryKeys(): LibraryKeys {
  const keys: LibraryKeys = {
    pixabay: process.env.NEXT_PUBLIC_PIXABAY_API_KEY || undefined,
    freesound: process.env.NEXT_PUBLIC_FREESOUND_API_KEY || undefined,
  };
  // Optional per-browser override (also lets tests inject stub keys).
  try {
    const raw = localStorage.getItem('igwecut.libraryKeys');
    if (raw) {
      const parsed = JSON.parse(raw) as LibraryKeys;
      if (parsed.pixabay) keys.pixabay = parsed.pixabay;
      if (parsed.freesound) keys.freesound = parsed.freesound;
    }
  } catch { /* ignore */ }
  return keys;
}

function licenceNote(license: string, username: string): string {
  const l = license.toLowerCase();
  if (l.includes('publicdomain') || l.includes('/zero/')) return 'CC0 · free to use, no credit needed';
  if (l.includes('by-nc')) return `CC BY-NC · credit ${username}, non-commercial only`;
  if (l.includes('by')) return `CC BY · credit ${username}`;
  return `Licence: ${license}`;
}

interface FreesoundHit {
  id: number;
  name: string;
  duration: number;
  license: string;
  username: string;
  previews?: Record<string, string>;
  url?: string;
}

export async function searchFreesound(query: string, kind: 'music' | 'sounds', token: string): Promise<LibraryItem[]> {
  const q = kind === 'music' ? `${query} music loop` : query;
  const params = new URLSearchParams({
    query: q,
    token,
    fields: 'id,name,duration,license,username,previews,url',
    page_size: '20',
    sort: 'rating_desc',
  });
  if (kind === 'music') params.set('filter', 'duration:[15 TO 600]');
  const res = await fetch(`https://freesound.org/apiv2/search/text/?${params}`);
  if (!res.ok) throw new Error(`Freesound search failed (${res.status}). Check the API key.`);
  const data = (await res.json()) as { results?: FreesoundHit[] };
  return (data.results ?? [])
    .filter((h) => h.previews?.['preview-hq-mp3'] || h.previews?.['preview-lq-mp3'])
    .map((h) => ({
      id: `freesound-${h.id}`,
      title: h.name.replace(/\.[a-z0-9]+$/i, ''),
      durationMs: Math.round(h.duration * 1000),
      licence: licenceNote(h.license, h.username),
      source: 'Freesound' as const,
      audioUrl: h.previews!['preview-hq-mp3'] || h.previews!['preview-lq-mp3'],
      pageUrl: h.url,
    }));
}

// Pixabay-ready path: their public API currently returns images/videos with
// no audio fields, so this normally yields []. If Pixabay ships audio hits
// (audio/audio_url fields), they are picked up automatically.
export async function searchPixabayMusic(query: string, key: string): Promise<LibraryItem[]> {
  const params = new URLSearchParams({ key, q: query, per_page: '20' });
  const res = await fetch(`https://pixabay.com/api/?${params}`);
  if (!res.ok) throw new Error(`Pixabay search failed (${res.status}).`);
  const data = (await res.json()) as { hits?: Record<string, unknown>[] };
  const items: LibraryItem[] = [];
  for (const hit of data.hits ?? []) {
    const url = (hit.audio_url || hit.audio || hit.music_url) as string | undefined;
    if (!url) continue;
    items.push({
      id: `pixabay-${hit.id}`,
      title: String(hit.title || hit.tags || 'Pixabay track'),
      durationMs: Math.round(Number(hit.duration || 0) * 1000),
      licence: 'Pixabay Content Licence · free to use',
      source: 'Pixabay',
      audioUrl: url,
      pageUrl: hit.pageURL as string | undefined,
    });
  }
  return items;
}

export async function searchLibrary(query: string, kind: 'music' | 'sounds'): Promise<{ items: LibraryItem[]; note?: string }> {
  const keys = libraryKeys();
  if (kind === 'music' && keys.pixabay) {
    try {
      const items = await searchPixabayMusic(query, keys.pixabay);
      if (items.length) return { items };
    } catch { /* fall through to Freesound */ }
    if (keys.freesound) {
      return {
        items: await searchFreesound(query, kind, keys.freesound),
        note: 'Pixabay has no music API yet, so music results come from Freesound.',
      };
    }
    return { items: [], note: 'Pixabay has no music API yet. Add a Freesound key to search music here.' };
  }
  if (!keys.freesound) return { items: [] };
  return { items: await searchFreesound(query, kind, keys.freesound) };
}

export async function downloadLibraryItem(item: LibraryItem): Promise<File> {
  const res = await fetch(item.audioUrl);
  if (!res.ok) throw new Error('That track could not be downloaded. Try another one.');
  const blob = await res.blob();
  const safe = item.title.replace(/[^\w\- ]+/g, '').trim().slice(0, 60) || 'Library track';
  return new File([blob], `${safe}.mp3`, { type: blob.type || 'audio/mpeg' });
}
