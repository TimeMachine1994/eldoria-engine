import { validate as validateStory } from '@eldoria/engine/story/validate';
import { validateWorld } from '@eldoria/engine/world/validate';
import { LEGEND, TERRAIN } from '@eldoria/engine/rules/terrain';
import type { Campaign, EntityKind } from './campaign';
import { ENTITY_KINDS } from './campaign';
import { toStory, toWorld } from './adapters';

export interface Issue {
	severity: 'error' | 'warning';
	/** The collection the problem is in (for the studio to jump to), or 'story'/'world' for engine checker lines. */
	kind: EntityKind | 'meta' | 'story' | 'world';
	entityId?: string;
	message: string;
}

/**
 * Every check a campaign must pass before it can be published: unique ids, cross references, battle maps and
 * encounter squares, and the engine's own story and world checkers.
 */
export function validateCampaign(c: Campaign): Issue[] {
	const out: Issue[] = [];
	const err = (kind: Issue['kind'], entityId: string | undefined, message: string) => out.push({ severity: 'error', kind, entityId, message });

	for (const kind of ENTITY_KINDS) {
		const seen = new Set<string>();
		for (const e of c[kind] as Array<{ id: string }>) {
			if (seen.has(e.id)) err(kind, e.id, `Two ${kind} share the id "${e.id}".`);
			seen.add(e.id);
		}
	}

	const ids = <K extends EntityKind>(k: K) => new Set((c[k] as Array<{ id: string }>).map((e) => e.id));
	const fieldMaps = ids('fieldMaps');
	const battleMaps = new Map(c.battleMaps.map((m) => [m.id, m]));
	const monsters = new Set([...ids('monsters'), ...ids('premadeHeroes')]);
	const items = ids('items');
	const storyMaps = ids('storyMaps');

	if (!fieldMaps.has(c.meta.start.map)) err('meta', undefined, `The start map "${c.meta.start.map}" does not exist.`);
	if (c.meta.prologue?.training && !c.encounters.some((e) => e.id === c.meta.prologue!.training))
		err('meta', undefined, `The training encounter "${c.meta.prologue.training}" does not exist.`);

	for (const m of c.battleMaps) {
		const w = m.rows[0].length;
		m.rows.forEach((row, y) => {
			if (row.length !== w) err('battleMaps', m.id, `Row ${y + 1} has ${row.length} squares; the first row has ${w}.`);
			for (let x = 0; x < row.length; x++) if (!LEGEND[row[x]]) err('battleMaps', m.id, `Square ${x},${y} has unknown terrain "${row[x]}".`);
		});
	}

	for (const e of c.encounters) {
		const map = battleMaps.get(e.map);
		if (!map) err('encounters', e.id, `Battle map "${e.map}" does not exist.`);
		if (e.storyMap && !storyMaps.has(e.storyMap)) err('encounters', e.id, `Story map "${e.storyMap}" does not exist.`);
		const standable = (x: number, y: number) => {
			const ch = map?.rows[y]?.[x];
			return ch !== undefined && !!LEGEND[ch] && TERRAIN[LEGEND[ch]].passable;
		};
		const taken = new Set<string>();
		for (const [x, y] of e.party.squares) {
			if (map && !standable(x, y)) err('encounters', e.id, `Party square ${x},${y} is off the map or blocked.`);
			taken.add(`${x},${y}`);
		}
		const foeIds = new Set<string>();
		for (const f of e.foes) {
			if (foeIds.has(f.id)) err('encounters', e.id, `Two foes share the id "${f.id}".`);
			foeIds.add(f.id);
			if (!monsters.has(f.monster)) err('encounters', e.id, `Foe ${f.id} uses unknown monster "${f.monster}".`);
			const [x, y] = f.at;
			if (map && !standable(x, y)) err('encounters', e.id, `Foe ${f.id} stands on ${x},${y}, which is off the map or blocked.`);
			if (taken.has(`${x},${y}`)) err('encounters', e.id, `Foe ${f.id} shares square ${x},${y} with another unit.`);
			taken.add(`${x},${y}`);
		}
	}

	for (const s of c.shops) for (const it of s.stock) if (!items.has(it)) err('shops', s.id, `Stock item "${it}" does not exist.`);

	const story = toStory(c);
	const world = toWorld(c);
	const scripts = c.scripts.map((s) => s.id);
	for (const line of validateStory(story, { fieldFlags: world.flags, scripts })) err('story', undefined, line);
	const known = { shops: c.shops.map((s) => s.id), respec: ['shrine'], battles: c.encounters.map((e) => e.id), scripts };
	// Figures may also come from the campaign's own uploaded sprite sheets.
	const sheets = c.assets.filter((a) => a.kind === 'sprite').map((a) => `${a.id}.json`);
	for (const line of validateWorld(world, story, known, sheets)) err('world', undefined, line);
	return out;
}
