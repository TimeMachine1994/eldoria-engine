import { z } from 'zod';
import { Condition, Effect, Id, Square } from './common';

/** Battle terrain legend (engine rules/terrain.ts LEGEND). */
export const BATTLE_TERRAIN_CHARS = ['.', '=', 'B', 'T', 'r', '^', 'g', '~', '#', 'w', '+', '/'] as const;

const Dice = z.string().regex(/^\s*\d+d\d+\s*([+-]\s*\d+)?\s*$/, 'Dice like 1d6, 2d4+1 or 1d8-1.');
const Crit = z.string().regex(/^(\d+-20\/)?[x×]\d+$/, 'Crit like x2, x3 or 19-20/x2.');

export const BattleMap = z.object({
	id: Id,
	name: z.string(),
	/** One string per row, one terrain character per square (see BATTLE_TERRAIN_CHARS). */
	rows: z.array(z.string()).min(1),
	/** Painted art layer id (an asset), drawn over the tiles. */
	painting: z.string().optional()
});

export const Attack = z.object({
	name: z.string(),
	bonus: z.number().int(),
	dice: Dice,
	dmgMod: z.number().int(),
	crit: Crit,
	mode: z.enum(['melee', 'thrown', 'projectile']),
	rangeIncrement: z.number().int().positive().optional(),
	paralysis: z.object({ dc: z.number().int(), duration: Dice, immuneRace: z.string() }).optional(),
	crossbow: z.boolean().optional(),
	twoHanded: z.boolean().optional()
});

export const Spell = z.object({
	id: z.enum(['grease', 'web', 'magicMissile']),
	uses: z.number().int().min(0),
	dc: z.number().int().min(0),
	level: z.number().int().min(0),
	scroll: z.boolean().optional()
});

/** A creature stat block (the engine's UnitDef, with dice as text). Encounters place copies of it. */
export const Monster = z.object({
	id: Id,
	name: z.string(),
	short: z.string().max(12),
	side: z.enum(['haterades', 'monsters']).default('monsters'),
	type: z.enum(['humanoid', 'undead', 'vermin']),
	race: z.string(),
	label: z.string(),
	art: z.string().optional(),
	hp: z.number().int().positive(),
	ac: z.number().int(),
	touchAc: z.number().int(),
	flatFootedAc: z.number().int(),
	dexMod: z.number().int(),
	strMod: z.number().int(),
	init: z.number().int(),
	speedFt: z.number().int().positive(),
	fort: z.number().int(),
	ref: z.number().int(),
	will: z.number().int(),
	feats: z.array(z.string()),
	bab: z.number().int().optional(),
	sneakAttack: Dice.optional(),
	damageReduction: z.number().int().min(0).optional(),
	vulnerableToFire: z.boolean().optional(),
	despair: z.object({ dc: z.number().int(), duration: Dice }).optional(),
	attacks: z.array(Attack).min(1),
	fullAttack: z.array(Attack).optional(),
	concentration: z.number().int().optional(),
	spells: z.array(Spell).optional(),
	alchemistsFire: z.number().int().min(0).optional(),
	prefersRanged: z.boolean().optional(),
	guardsWithin: z.number().int().min(0).optional()
});

/** Changes to one foe's stat block for one difficulty. `attackBonusAdd` adds to every attack; `attackBonus` and `dmgMod` set them. */
export const FoeTuning = z.object({
	hp: z.number().int().positive().optional(),
	ac: z.number().int().optional(),
	flatFootedAc: z.number().int().optional(),
	damageReduction: z.number().int().min(0).optional(),
	attackBonus: z.number().int().optional(),
	attackBonusAdd: z.number().int().optional(),
	dmgMod: z.number().int().optional()
});
export const Difficulty = z.enum(['story', 'normal', 'hard']);

export const EncounterFoe = z.object({
	/** Unit id in the battle (unique within the encounter). */
	id: Id,
	monster: z.string(),
	name: z.string().optional(),
	short: z.string().optional(),
	at: Square,
	tuning: z.partialRecord(Difficulty, FoeTuning).optional(),
	/** Hit points scale with party size: base x (size / basePartySize)^power x mul[difficulty], at least min. */
	hpScale: z
		.object({
			basePartySize: z.number().int().positive(),
			power: z.union([z.literal(1), z.literal(2)]),
			powerByDifficulty: z.partialRecord(Difficulty, z.union([z.literal(1), z.literal(2)])).optional(),
			mul: z.partialRecord(Difficulty, z.number().positive()).optional(),
			min: z.number().int().positive().default(1)
		})
		.optional()
});

export const Encounter = z.object({
	id: Id,
	title: z.string(),
	map: z.string(),
	/** Squares that change before the battle, e.g. a cart that is gone after a story map action. */
	mapEdits: z.array(z.object({ at: Square, to: z.enum(BATTLE_TERRAIN_CHARS), whenMapAction: z.string() })).optional(),
	party: z.object({
		/** all: every standing hero; lead: only the party lead (a duel). */
		who: z.enum(['all', 'lead']).default('all'),
		squares: z.array(Square).min(1)
	}),
	/** Foes in priority order. With `foeCount`, the first N come. */
	foes: z.array(EncounterFoe).min(1),
	/** How many foes come: round(foes x size / basePartySize), then x mul or + add by difficulty, clamped to 1..foes. */
	foeCount: z
		.object({
			basePartySize: z.number().int().positive(),
			mul: z.partialRecord(Difficulty, z.number().positive()).optional(),
			add: z.partialRecord(Difficulty, z.number().int()).optional()
		})
		.optional(),
	rules: z
		.object({
			/** After this many rounds the side with more hit points (as a share of max) wins. */
			roundLimit: z.number().int().positive().optional(),
			/** A story map action that makes the fight lethal (shown in results). */
			lethalWhenMapAction: z.string().optional()
		})
		.optional(),
	rewards: z.object({ xpEach: z.number().int().min(0), gold: z.number().int().min(0), foundWhere: z.string().optional(), winFlag: z.string().optional() }),
	text: z.object({ winHeadline: z.string().optional(), won: z.array(z.string()).optional(), lost: z.array(z.string()).optional() }).default({}),
	/** The story map (designer notes + triggers) whose battle_start/won/lost triggers belong to this battle. */
	storyMap: z.string().optional(),
	/** Shown in the studio; never used by the rules. */
	notes: z.string().optional(),
	when: Condition.optional(),
	onWin: z.array(Effect).optional()
});
