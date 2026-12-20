/**
 * Client-only Phaser setup: one game per screen, sharp on high-density screens (renderer/hidpi.ts), loading art
 * from the built-in Eldoria pack. Import this only from components that never render on the server.
 */
import Phaser from 'phaser';
import { hiDpiCanvas } from '@eldoria/renderer/hidpi';
import { configureAssets } from '@eldoria/renderer/assets';
import { setMapViewOverride } from '@eldoria/engine/view/view';
import { campaignPortrait } from './assets';

export const PACK_BASE = '/packs/eldoria/';
let configured = false;

/** A campaign configured its own art (configureCampaignAssets): keep it. */
export function markAssetsConfigured(): void {
	configured = true;
}

function hasWebgl(): boolean {
	try {
		const probe = document.createElement('canvas');
		const ctx = (probe.getContext('webgl') ?? probe.getContext('experimental-webgl')) as WebGLRenderingContext | null;
		ctx?.getExtension('WEBGL_lose_context')?.loseContext();
		return !!ctx;
	} catch {
		return false;
	}
}

export function createGame(parent: HTMLElement, width: number, height: number): Phaser.Game {
	if (!configured) {
		configureAssets(__ELDORIA_PACK__);
		configured = true;
	}
	// ?view=iso|square: the board for this visit, over Settings > Map view (browser tests check both views).
	setMapViewOverride(new URLSearchParams(location.search).get('view'));
	const webgl = hasWebgl();
	const hi = hiDpiCanvas();
	const game = new Phaser.Game({
		type: webgl ? Phaser.WEBGL : Phaser.CANVAS,
		canvas: webgl ? hi.canvas : undefined,
		parent,
		backgroundColor: '#dfe6f2',
		width,
		height,
		scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
		input: { activePointers: 3 },
		render: { antialias: true },
		loader: { baseURL: PACK_BASE },
		banner: false
	});
	hi.attach(game);
	return game;
}

/** A portrait image for a figure id from the pack, or null when the pack has none. */
export function portraitUrl(figure: string | null | undefined): string | null {
	if (!figure) return null;
	const custom = campaignPortrait(figure);
	if (custom) return custom;
	const file = `${figure}-portrait.png`;
	return __ELDORIA_PACK__.sprites.includes(file) ? `${PACK_BASE}sprites/${file}` : null;
}

/** Touch-first device: the phone camera and the on-screen pad. */
export const isTouch = (): boolean => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
