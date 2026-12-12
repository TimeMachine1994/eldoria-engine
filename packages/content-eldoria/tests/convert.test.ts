import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Campaign, monsterToUnit, toStory, toWorld, validateCampaign } from '@eldoria/schema';
import { buildStory } from '@eldoria/engine/story/load';
import { buildWorld } from '@eldoria/engine/world/load';
import { ITEMS } from '@eldoria/engine/rpg/items';
import { FIRE_BEETLE, GHOUL, HATERADES, MUMMY } from '@eldoria/engine/data/roster';
import { convertProto } from '../src/convert';

const glob = (g: Record<string, unknown>) => g as Record<string, string>;
const files = {
	story: glob(import.meta.glob('../../engine/story/**/*.yaml', { query: '?raw', import: 'default', eager: true })),
	world: glob(import.meta.glob('../../engine/world/**/*.yaml', { query: '?raw', import: 'default', eager: true })),
	camp: glob(import.meta.glob('../../engine/story/camp/*.yaml', { query: '?raw', import: 'default', eager: true }))
};
// Story files without the camp talks, as the game's buildStory saw them.
const storyOnly = Object.fromEntries(Object.entries(files.story).filter(([p]) => !p.includes('/camp/')));

const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const out = new URL('../campaign.json', import.meta.url);
const campaign = Campaign.parse(convertProto({ ...files, story: storyOnly }));

describe('Eldoria conversion', () => {
	it('parses against the campaign schema and passes every campaign check', () => {
		expect(validateCampaign(campaign)).toEqual([]);
	});

	it('keeps the story exactly as the YAML loader built it', () => {
		expect(plain(toStory(campaign))).toEqual(plain(buildStory(storyOnly)));
	});

	it('keeps the field world exactly as the YAML loader built it', () => {
		expect(plain(toWorld(campaign))).toEqual(plain(buildWorld(files.world)));
	});

	it('keeps every item', () => {
		expect(Object.fromEntries(campaign.items.map((i) => [i.id, i]))).toEqual(plain(ITEMS));
	});

	it('round-trips stat blocks into the same engine units', () => {
		const m = (id: string) => campaign.monsters.find((x) => x.id === id)!;
		expect(monsterToUnit(m('ghoul'), 'g', 'Ghoul', 'G')).toEqual(plain({ ...GHOUL, id: 'g', name: 'Ghoul', short: 'G' }));
		expect(monsterToUnit(m('fire_beetle'), 'b', 'B', 'B')).toEqual(plain({ ...FIRE_BEETLE, id: 'b', name: 'B', short: 'B' }));
		expect(monsterToUnit(m('mummy'), 'mummy', 'Mummy', 'M')).toEqual(plain({ ...MUMMY, id: 'mummy', name: 'Mummy', short: 'M' }));
		for (const h of HATERADES) {
			const p = campaign.premadeHeroes.find((x) => x.id === h.id)!;
			expect(monsterToUnit(p)).toEqual(plain(h));
		}
	});

	it('campaign.json is up to date (run `pnpm convert` after changing the reference content)', () => {
		const text = `${JSON.stringify(campaign, null, '\t')}\n`;
		if (process.env.UPDATE || !existsSync(out)) writeFileSync(out, text);
		expect(readFileSync(out, 'utf8')).toBe(text);
	});
});
