import { z } from 'zod';
import { Id } from './common';

const base = { id: Id, name: z.string(), price: z.number().min(0), text: z.string() };

export const Item = z.discriminatedUnion('kind', [
	z.object({
		kind: z.literal('weapon'),
		...base,
		category: z.enum(['simple', 'martial']),
		hand: z.enum(['light', 'one', 'two', 'ranged']),
		dmg: z.string(),
		crit: z.string(),
		mode: z.enum(['melee', 'thrown', 'projectile']),
		range: z.number().int().positive().optional(),
		dmgType: z.string(),
		finesse: z.boolean().optional(),
		strDamage: z.enum(['full', 'penalty', 'none']),
		crossbow: z.boolean().optional()
	}),
	z.object({
		kind: z.literal('armor'),
		...base,
		armor: z.enum(['light', 'medium', 'heavy']),
		ac: z.number().int(),
		maxDex: z.number().int(),
		checkPenalty: z.number().int(),
		spellFailure: z.number().int()
	}),
	z.object({ kind: z.literal('shield'), ...base, ac: z.number().int(), checkPenalty: z.number().int(), spellFailure: z.number().int() }),
	z.object({ kind: z.literal('consumable'), ...base })
]);

export const Shop = z.object({
	id: Id,
	name: z.string(),
	keeper: z.string(),
	stock: z.array(z.string()).min(1),
	discountFlag: z.string().optional()
});
