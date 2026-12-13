import type { FilterKey, Ratio, TextAnim, TextKind, TransitionKey } from './types';

/**
 * One-click templates: original IgweCut layouts. Applying one sets the shape,
 * drops styled, editable text/sticker items across the start of the timeline,
 * and where it suits, puts a filter/wipe on clips already there. Everything
 * stays editable afterwards, and one undo removes the lot.
 */
export interface TemplateItem {
  content: string;
  startMs: number;
  durationMs: number;
  size: number;
  color: string;
  weight: number;
  y: number;
  x?: number;
  kind?: TextKind;
  anim?: TextAnim;
}

export interface Template {
  id: string;
  name: string;
  blurb: string;
  ratio: Ratio;
  filter?: FilterKey;
  transition?: TransitionKey;
  items: TemplateItem[];
}

const GOLD = '#f2c94c';
const WHITE = '#ffffff';

export const TEMPLATES: Template[] = [
  {
    id: 'reel-intro',
    name: 'Reel Intro',
    blurb: '9:16 hook title that pops in, then a follow prompt.',
    ratio: '9:16',
    filter: 'vivid',
    transition: 'wipe-right',
    items: [
      { content: 'WAIT FOR IT…', startMs: 0, durationMs: 2500, size: 110, color: GOLD, weight: 800, y: 18, anim: 'pop' },
      { content: '⭐', startMs: 0, durationMs: 2500, size: 160, color: WHITE, weight: 800, y: 32, kind: 'sticker', anim: 'pop' },
      { content: 'Watch till the end', startMs: 2500, durationMs: 3000, size: 72, color: WHITE, weight: 700, y: 85, anim: 'fade' },
      { content: 'FOLLOW FOR MORE', startMs: 5500, durationMs: 3000, size: 80, color: GOLD, weight: 800, y: 85, kind: 'sticker', anim: 'pop' },
    ],
  },
  {
    id: 'product-promo',
    name: 'Product Promo',
    blurb: '9:16 sales layout: badge, price line, call to action.',
    ratio: '9:16',
    filter: 'vivid',
    items: [
      { content: 'NEW', startMs: 0, durationMs: 4000, size: 90, color: GOLD, weight: 800, y: 12, x: 20, kind: 'sticker', anim: 'pop' },
      { content: 'Your product name', startMs: 0, durationMs: 4000, size: 96, color: WHITE, weight: 800, y: 72, anim: 'fade' },
      { content: 'Only ₦0,000 — edit me', startMs: 1500, durationMs: 4000, size: 72, color: GOLD, weight: 700, y: 82, anim: 'fade' },
      { content: 'ORDER NOW', startMs: 4500, durationMs: 3500, size: 96, color: WHITE, weight: 800, y: 80, kind: 'sticker', anim: 'pop' },
    ],
  },
  {
    id: 'quote',
    name: 'Quote',
    blurb: '1:1 calm quote card with a faded look.',
    ratio: '1:1',
    filter: 'faded',
    items: [
      { content: '“Your quote goes here.”', startMs: 0, durationMs: 6000, size: 84, color: WHITE, weight: 700, y: 45, anim: 'fade' },
      { content: '— Your name', startMs: 1000, durationMs: 5000, size: 56, color: GOLD, weight: 600, y: 68, anim: 'fade' },
    ],
  },
  {
    id: 'business-ad',
    name: 'Business Ad',
    blurb: '16:9 advert: business name, offer, contact line.',
    ratio: '16:9',
    filter: 'warm',
    transition: 'wipe-left',
    items: [
      { content: 'Your Business Name', startMs: 0, durationMs: 3500, size: 104, color: WHITE, weight: 800, y: 22, anim: 'pop' },
      { content: 'What you offer, in one line', startMs: 500, durationMs: 3500, size: 64, color: GOLD, weight: 600, y: 38, anim: 'fade' },
      { content: 'Call or WhatsApp: 0800 000 0000', startMs: 3500, durationMs: 4000, size: 72, color: WHITE, weight: 700, y: 82, anim: 'fade' },
      { content: '📍 Your location here', startMs: 3500, durationMs: 4000, size: 56, color: WHITE, weight: 600, y: 92, anim: 'fade' },
    ],
  },
  {
    id: 'birthday',
    name: 'Birthday',
    blurb: '9:16 celebration with confetti energy.',
    ratio: '9:16',
    filter: 'vivid',
    transition: 'wipe-down',
    items: [
      { content: '🎉', startMs: 0, durationMs: 5000, size: 220, color: WHITE, weight: 800, y: 25, kind: 'sticker', anim: 'pop' },
      { content: 'HAPPY BIRTHDAY!', startMs: 0, durationMs: 5000, size: 104, color: GOLD, weight: 800, y: 55, anim: 'pop' },
      { content: 'Name here', startMs: 800, durationMs: 4200, size: 84, color: WHITE, weight: 700, y: 68, anim: 'fade' },
      { content: '🎂 Many more years!', startMs: 5000, durationMs: 3500, size: 72, color: WHITE, weight: 700, y: 60, anim: 'fade' },
    ],
  },
  {
    id: 'before-after',
    name: 'Before / After',
    blurb: '4:5 transformation labels with a wipe between clips.',
    ratio: '4:5',
    transition: 'wipe-right',
    items: [
      { content: 'BEFORE', startMs: 0, durationMs: 3000, size: 96, color: WHITE, weight: 800, y: 12, kind: 'sticker', anim: 'fade' },
      { content: 'AFTER ✨', startMs: 3000, durationMs: 4000, size: 96, color: GOLD, weight: 800, y: 12, kind: 'sticker', anim: 'pop' },
      { content: 'See the difference?', startMs: 5000, durationMs: 3000, size: 64, color: WHITE, weight: 700, y: 88, anim: 'fade' },
    ],
  },
  {
    id: 'podcast-clip',
    name: 'Podcast Clip',
    blurb: '9:16 talking-head layout with a topic banner.',
    ratio: '9:16',
    filter: 'cool',
    items: [
      { content: 'TOP TIP', startMs: 0, durationMs: 6000, size: 72, color: GOLD, weight: 800, y: 10, kind: 'sticker', anim: 'pop' },
      { content: 'Today’s topic here', startMs: 0, durationMs: 6000, size: 80, color: WHITE, weight: 800, y: 20, anim: 'fade' },
      { content: 'Full episode in bio', startMs: 6000, durationMs: 3000, size: 60, color: WHITE, weight: 600, y: 88, anim: 'fade' },
    ],
  },
];
