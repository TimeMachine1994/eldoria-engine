/**
 * One-way converter: the FE-ELDORIA reference content (story/ and world/ YAML, camp talks, and the TS registries for
 * battle maps, monsters, encounters, items and shops) into one campaign document. tests/convert.test.ts runs it and
 * checks that the result plays exactly like the reference; `pnpm convert` rewrites campaign.json.
 */
import { buildStory, storyTests } from '@eldoria/engine/story/load';
import { buildWorld } from '@eldoria/engine/world/load';
import { parseCampTalks } from '@eldoria/engine/rpg/camp';
import { ITEMS } from '@eldoria/engine/rpg/items';
import { VERAS_STALL } from '@eldoria/engine/rpg/shop';
import { FIELD_BATTLES } from '@eldoria/engine/rpg/battles';
import { GRAVEWATCH_FORD } from '@eldoria/engine/data/maps';
import { MARKET_SQUARE, DUEL_FOE_SQUARE, DUEL_HERO_SQUARE, FORGE_CART, theodogre } from '@eldoria/engine/data/arenas';
import { OWL_HERO_SQUARES, OWL_NEST_SQUARE, OWL_ROOST, DUEL_ROUNDS, giantOwl } from '@eldoria/engine/rpg/arenas';
import { FIRE_BEETLE, GHOUL, HATERADES, MUMMY, SCENARIO_UNITS } from '@eldoria/engine/data/roster';
import type { Pos } from '@eldoria/engine/rules/grid';
import { SCHEMA_VERSION, unitToMonster, type CampaignInput } from '@eldoria/schema';

export interface ProtoFiles {
	story: Record<string, string>;
	world: Record<string, string>;
	camp: Record<string, string>;
}

const sq = (p: Pos): [number, number] => [p.x, p.y];

const FORD_LOST = ['The party pulls back across the river and wakes on the bank, hurt but alive.', 'Rest at a camp before you try again.'];
const TRAINING_DONE = ['Your heroes watched every move from the bank.', 'Next, each of your heroes picks a class.'];
const OWL_WON = ['The hen falls from her nest. One egg is yours to take to Hesper, but her bonus is lost.'];

export function convertProto(files: ProtoFiles): CampaignInput {
	const story = buildStory(files.story);
	const world = buildWorld(files.world);
	const heroSquares = SCENARIO_UNITS.filter((s) => s.def.side === 'haterades').map((s) => sq(s.pos));
	const fordFoes = [
		{ id: 'ghoul1', monster: 'ghoul', short: 'G1', at: [12, 3] },
		{ id: 'beetle1', monster: 'fire_beetle', short: 'B1', at: [10, 4] },
		{ id: 'ghoul2', monster: 'ghoul', short: 'G2', at: [13, 6] },
		{ id: 'beetle2', monster: 'fire_beetle', short: 'B2', at: [10, 7] },
		{ id: 'ghoul3', monster: 'ghoul', short: 'G3', at: [12, 9] },
		{ id: 'beetle3', monster: 'fire_beetle', short: 'B3', at: [11, 8] },
		{ id: 'ghoul4', monster: 'ghoul', short: 'G4', at: [14, 2] },
		{ id: 'ghoul5', monster: 'ghoul', short: 'G5', at: [14, 10] }
	] as const;
	const fb = FIELD_BATTLES;
	const marketRows = MARKET_SQUARE.rows;
	if (marketRows[FORGE_CART.y][FORGE_CART.x] !== 'w') throw new Error('market square: the forge cart square moved');

	return {
		schemaVersion: SCHEMA_VERSION,
		meta: {
			id: 'eldoria',
			title: 'Eldoria',
			blurb:
				'Make a party of four (or play as the Haterades), walk the walled city, take jobs from its townsfolk and fight with d20 dice. From the Eldoria D&D campaign.',
			author: 'FE-ELDORIA',
			start: { map: 'eldoria_market' },
			party: { modes: ['custom', 'haterades'], size: 4 },
			prologue: { training: 'training' },
			difficulties: ['story', 'normal', 'hard']
		},
		flags: story.flags,
		quests: story.quests,
		choices: story.choices,
		cutscenes: story.cutscenes,
		storyMaps: story.maps,
		storyTests: storyTests(files.story) as CampaignInput['storyTests'],
		npcs: Object.values(world.npcs),
		dialogues: Object.values(world.dialogues),
		fieldMaps: Object.values(world.maps),
		fieldFlags: world.flags,
		battleMaps: [
			{ id: 'gravewatch_ford', name: GRAVEWATCH_FORD.name, rows: [...GRAVEWATCH_FORD.rows], painting: 'gravewatch-ford' },
			{ id: 'market_square', name: MARKET_SQUARE.name, rows: [...marketRows], painting: 'market-square' },
			{ id: 'owl_roost', name: OWL_ROOST.name, rows: [...OWL_ROOST.rows], painting: 'owl-roost' }
		],
		monsters: [
			unitToMonster(GHOUL, 'ghoul', 'Ghoul', 'G'),
			unitToMonster(FIRE_BEETLE, 'fire_beetle', 'Giant Fire Beetle', 'B'),
			unitToMonster(MUMMY, 'mummy', 'Mummy', 'M'),
			unitToMonster(theodogre('normal'), 'theodogre', 'Theodogre', 'Theodogre'),
			unitToMonster(giantOwl('normal'), 'giant_owl', 'Giant Owl', 'Owl')
		],
		premadeHeroes: HATERADES.map((h) => unitToMonster(h, h.id, h.name, h.short)),
		encounters: [
			{
				id: 'training',
				title: fb.training.title,
				map: 'gravewatch_ford',
				party: { who: 'all', squares: heroSquares },
				foes: fordFoes.filter((f) => f.monster === 'fire_beetle').map((f) => ({ ...f, at: [...f.at] as [number, number] })),
				rewards: { xpEach: 0, gold: 0 },
				text: { winHeadline: fb.training.winHeadline, won: TRAINING_DONE, lost: [...(fb.training.lostLines ?? []), ...TRAINING_DONE] },
				notes: 'The new-game training fight: four Haterades against three fire beetles, so the player learns the controls.'
			},
			{
				id: 'gravewatch_ford',
				title: fb.gravewatch_ford.title,
				map: 'gravewatch_ford',
				party: { who: 'all', squares: heroSquares },
				foes: fordFoes.map((f) => ({ ...f, at: [...f.at] as [number, number] })),
				foeCount: { basePartySize: 7, mul: { story: 0.6 }, add: { hard: 2 } },
				rewards: { xpEach: fb.gravewatch_ford.xpEach, gold: fb.gravewatch_ford.gold, winFlag: fb.gravewatch_ford.winFlag },
				text: { lost: FORD_LOST }
			},
			{
				id: 'gravewatch_crypt',
				title: fb.gravewatch_crypt.title,
				map: 'gravewatch_ford',
				party: { who: 'all', squares: heroSquares },
				foes: [
					{
						id: 'mummy',
						monster: 'mummy',
						at: [14, 2],
						tuning: {
							story: { ac: 16, flatFootedAc: 16, damageReduction: 2, dmgMod: 4 },
							normal: { ac: 17, flatFootedAc: 17, damageReduction: 3, dmgMod: 6 }
						},
						hpScale: { basePartySize: 7, power: 2, powerByDifficulty: { hard: 1 }, mul: { story: 0.6, normal: 1.2 }, min: 12 }
					}
				],
				rewards: { xpEach: fb.gravewatch_crypt.xpEach, gold: fb.gravewatch_crypt.gold, foundWhere: fb.gravewatch_crypt.foundWhere },
				text: { lost: fb.gravewatch_crypt.lostLines },
				storyMap: 'gravewatch_crypt'
			},
			{
				id: 'market_duel',
				title: fb.market_duel.title,
				map: 'market_square',
				mapEdits: [{ at: sq(FORGE_CART), to: '=', whenMapAction: 'remove_forge_cart' }],
				party: { who: 'lead', squares: [sq(DUEL_HERO_SQUARE)] },
				foes: [
					{
						id: 'theodogre',
						monster: 'theodogre',
						at: sq(DUEL_FOE_SQUARE),
						tuning: { story: { hp: 15, attackBonus: 4 }, hard: { hp: 27, attackBonus: 7, ac: 16, flatFootedAc: 15 } }
					}
				],
				rules: { roundLimit: DUEL_ROUNDS, lethalWhenMapAction: 'lethal_duel' },
				rewards: { xpEach: fb.market_duel.xpEach, gold: 0 },
				storyMap: 'market_duel'
			},
			{
				id: 'owl_roost',
				title: fb.owl_roost.title,
				map: 'owl_roost',
				party: { who: 'all', squares: OWL_HERO_SQUARES.map(sq) },
				foes: [
					{
						id: 'owl_hen',
						monster: 'giant_owl',
						at: sq(OWL_NEST_SQUARE),
						tuning: { story: { hp: 18, attackBonusAdd: -2 }, hard: { hp: 34, attackBonusAdd: 1 } }
					}
				],
				rewards: { xpEach: fb.owl_roost.xpEach, gold: 0 },
				text: { winHeadline: fb.owl_roost.winHeadline, won: OWL_WON, lost: fb.owl_roost.lostLines }
			}
		],
		items: Object.values(ITEMS).map((i) => JSON.parse(JSON.stringify(i))),
		shops: [{ id: 'veras_wares', name: VERAS_STALL.name, keeper: VERAS_STALL.keeper, stock: [...VERAS_STALL.stock], discountFlag: VERAS_STALL.discountFlag }],
		campTalks: parseCampTalks(files.camp)
	};
}
