import type { Player } from './player';

/** The editor has one player. Components reach it here instead of passing it down every level. */
export const playerRef: { current: Player | null } = { current: null };
