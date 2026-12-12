/**
 * The art a game uses: the built-in Eldoria pack plus a campaign's uploaded art (Campaign.assets). Sprites
 * (kind "sprite", id = figure id, meta.atlas = frames), portraits (kind "portrait", meta.figure) and painted map
 * layers (kind "painting", meta.mapKind + meta.map + meta.rows).
 */
import { configureAssets, type AssetManifest, type PaintedMap } from '@eldoria/renderer/assets';
import type { Campaign } from '@eldoria/schema';

let portraits: Record<string, string> = {};

export function campaignPortrait(figure: string): string | null {
	return portraits[figure] ?? null;
}

export function configureCampaignAssets(campaign: Pick<Campaign, 'assets' | 'battleMaps'> | null): void {
	const pack = __ELDORIA_PACK__;
	const sheets: NonNullable<AssetManifest['sheets']> = {};
	const painted: Record<string, PaintedMap> = { ...pack.painted };
	portraits = {};
	// Phaser puts its pack base URL in front of relative paths, so uploaded art needs absolute URLs.
	const abs = (u: string) => (typeof location === 'undefined' ? u : new URL(u, location.origin).href);
	for (const raw of campaign?.assets ?? []) {
		const a = { ...raw, url: abs(raw.url) };
		const meta = a.meta as Record<string, unknown>;
		if (a.kind === 'sprite' && meta.atlas) sheets[a.id] = { png: a.url, atlas: meta.atlas as object };
		else if (a.kind === 'portrait') portraits[String(meta.figure ?? a.id.replace(/-portrait$/, ''))] = a.url;
		else if (a.kind === 'painting' && Array.isArray(meta.rows)) {
			const mapKind = meta.mapKind === 'field' ? 'field' : 'battle';
			const mapId = String(meta.map ?? '');
			const name = mapKind === 'battle' ? (campaign?.battleMaps.find((m) => m.id === mapId)?.name ?? mapId) : mapId;
			painted[`asset-${a.id}`] = { kind: mapKind, name, file: a.url, small: a.url, rows: meta.rows as string[] };
		}
	}
	configureAssets({ ...pack, sheets, painted });
}
