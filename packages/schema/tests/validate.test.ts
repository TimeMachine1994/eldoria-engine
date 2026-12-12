import { describe, expect, it } from 'vitest';
import { Campaign, migrateCampaign, SCHEMA_VERSION, validateCampaign, type CampaignInput } from '../src';

/** The smallest campaign that passes every check: one field map, one battle map, one monster, one encounter. */
const minimal = (): CampaignInput => ({
	schemaVersion: SCHEMA_VERSION,
	meta: { id: 'tiny', title: 'Tiny', start: { map: 'town' }, party: { modes: ['custom'] } },
	flags: {},
	quests: [],
	choices: [],
	cutscenes: [],
	storyMaps: [],
	npcs: [],
	dialogues: [],
	fieldMaps: [{ id: 'town', title: 'Town', tiles: ['.....', '.....'], spawns: [{ id: 'start', x: 1, y: 1, facing: 'down' }], exits: [], npcs: [], objects: [], triggers: [] }],
	battleMaps: [{ id: 'yard', name: 'Yard', rows: ['.....', '.....', '.....'] }],
	monsters: [
		{
			id: 'rat', name: 'Rat', short: 'R', type: 'vermin', race: 'Rat', label: 'Dire rat', hp: 5, ac: 15, touchAc: 14, flatFootedAc: 12,
			dexMod: 3, strMod: 0, init: 3, speedFt: 40, fort: 3, ref: 5, will: 3, feats: [],
			attacks: [{ name: 'Bite', bonus: 4, dice: '1d4', dmgMod: 0, crit: 'x2', mode: 'melee' }]
		}
	],
	encounters: [
		{ id: 'rats', title: 'Rats', map: 'yard', party: { squares: [[0, 1]] }, foes: [{ id: 'rat1', monster: 'rat', at: [4, 1] }], rewards: { xpEach: 100, gold: 5 } }
	],
	items: [],
	shops: []
});

describe('validateCampaign', () => {
	it('passes a minimal campaign', () => {
		expect(validateCampaign(Campaign.parse(minimal()))).toEqual([]);
	});

	it('names each broken reference and square', () => {
		const c = minimal();
		c.meta.start.map = 'nowhere';
		c.encounters[0].foes.push({ id: 'rat1', monster: 'ghost', at: [9, 9] });
		c.encounters[0].party.squares.push([4, 1]);
		c.shops.push({ id: 'shop', name: 'Shop', keeper: 'K', stock: ['sword'] });
		const msgs = validateCampaign(Campaign.parse(c)).map((i) => `${i.kind}:${i.entityId ?? ''}:${i.message}`);
		expect(msgs).toEqual(
			expect.arrayContaining([
				'meta::The start map "nowhere" does not exist.',
				'encounters:rats:Two foes share the id "rat1".',
				'encounters:rats:Foe rat1 uses unknown monster "ghost".',
				'encounters:rats:Foe rat1 stands on 9,9, which is off the map or blocked.',
				'encounters:rats:Foe rat1 shares square 4,1 with another unit.',
				'shops:shop:Stock item "sword" does not exist.'
			])
		);
	});

	it('flags ragged rows and unknown terrain', () => {
		const c = minimal();
		c.battleMaps[0].rows = ['.....', '..?', '.....'];
		const msgs = validateCampaign(Campaign.parse(c)).map((i) => i.message);
		expect(msgs).toContain('Row 2 has 3 squares; the first row has 5.');
		expect(msgs).toContain('Square 2,1 has unknown terrain "?".');
	});

	it('rejects bad dice and ids at parse time', () => {
		const c = minimal();
		c.monsters[0].attacks[0].dice = 'd6';
		expect(() => Campaign.parse(c)).toThrow(/Dice like 1d6/);
		const d = minimal();
		d.encounters[0].id = 'has space';
		expect(() => Campaign.parse(d)).toThrow(/no spaces/);
	});
});

describe('migrateCampaign', () => {
	it('reads the current version and refuses newer ones in plain words', () => {
		expect(migrateCampaign(minimal()).meta.id).toBe('tiny');
		expect(() => migrateCampaign({ ...minimal(), schemaVersion: SCHEMA_VERSION + 1 })).toThrow(/newer version of Eldoria/);
		expect(() => migrateCampaign([])).toThrow(/not a campaign/);
	});
});
