import { DEFAULT_LEGEND } from '@eldoria/engine/world/types';
import { LEGEND, TERRAIN } from '@eldoria/engine/rules/terrain';

export interface Swatch {
	ch: string;
	name: string;
	color: string;
	/** Blocks walking: drawn with a hatch so it reads without colour (accessibility). */
	blocks: boolean;
}

const FIELD_COLORS: Record<string, string> = {
	grass: '#7cc96b',
	road: '#d9b27a',
	floor: '#c9c2b4',
	wall: '#6b6b78',
	water: '#4a90d9',
	tree: '#2f7a3a',
	building: '#b5513a',
	door: '#8a5a2b',
	bridge: '#a0743f',
	shrub: '#5aa65a'
};
const FIELD_WALK = new Set(['grass', 'road', 'floor', 'door', 'bridge']);

export const FIELD_SWATCHES: Swatch[] = Object.entries(DEFAULT_LEGEND).map(([ch, t]) => ({
	ch,
	name: t[0].toUpperCase() + t.slice(1),
	color: FIELD_COLORS[t] ?? '#999',
	blocks: !FIELD_WALK.has(t)
}));

const BATTLE_COLORS: Record<string, string> = {
	grass: '#7cc96b',
	road: '#d9b27a',
	bridge: '#a0743f',
	forest: '#3f8f45',
	rubble: '#a39a8c',
	hill: '#b9a46a',
	grave: '#9a9a8a',
	water: '#4a90d9',
	wall: '#6b6b78',
	woodwall: '#8a5a2b',
	doorClosed: '#6e4422',
	doorOpen: '#c08a50'
};

export const BATTLE_SWATCHES: Swatch[] = Object.entries(LEGEND).map(([ch, id]) => ({
	ch,
	name: TERRAIN[id].name,
	color: BATTLE_COLORS[id] ?? '#999',
	blocks: !TERRAIN[id].passable
}));
