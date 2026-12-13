export type AssetKind = 'video' | 'image' | 'audio';
export type TrackKind = 'video' | 'audio' | 'text';
export type FilterKey = 'none' | 'mono' | 'warm' | 'cool' | 'vivid' | 'faded' | 'soft';
export type Ratio = '9:16' | '16:9' | '1:1' | '4:5';
export type TransitionKey = 'none' | 'wipe-left' | 'wipe-right' | 'wipe-up' | 'wipe-down';
export type TextKind = 'text' | 'caption' | 'sticker';
export type TextAnim = 'none' | 'fade' | 'pop';

export interface Asset {
  id: string;
  name: string;
  kind: AssetKind;
  mime: string;
  size: number;
  durationMs: number;
  width: number;
  height: number;
  thumb?: string;
}

export interface Track {
  id: string;
  kind: TrackKind;
  position: number;
}

export interface Clip {
  id: string;
  trackId: string;
  assetId: string;
  startMs: number;
  inMs: number;
  outMs: number;
  speed: number;
  volume: number;
  fadeInMs?: number;
  fadeOutMs?: number;
  filter?: FilterKey;
  transitionIn?: TransitionKey;
  transitionMs?: number;
  // Chroma key (green screen)
  chromaEnabled?: boolean;
  chromaColor?: string; // hex, default #00b140
  chromaSimilarity?: number; // 0-100
  chromaSmoothness?: number; // 0-100
  // Auto background removal (person cutout, runs in the browser)
  bgRemove?: boolean;
  // Adjustments, 100 is neutral
  brightness?: number;
  contrast?: number;
  saturation?: number;
  // Transform
  scale?: number; // percent, 100 fills as before
  posX?: number; // percent across frame, 50 centred
  posY?: number; // percent down frame, 50 centred
  opacity?: number; // percent
  rotation?: number; // degrees
}

export interface TextItem {
  id: string;
  trackId: string;
  content: string;
  startMs: number;
  durationMs: number;
  size: number;
  color: string;
  weight: number;
  y: number;
  x?: number; // percent across the frame, 50 is centred
  kind?: TextKind;
  sourceClipId?: string; // captions remember which clip they came from
  anim?: TextAnim; // fade or pop in/out
}

export interface Project {
  id: string;
  name: string;
  ratio: Ratio;
  fps: number;
  tracks: Track[];
  clips: Clip[];
  texts: TextItem[];
  revision: number;
  createdAt: string;
  updatedAt: string;
}
