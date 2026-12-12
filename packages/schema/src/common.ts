import { z } from 'zod';
import type { Condition as ConditionT, Effect as EffectT } from '@eldoria/engine/story/types';

/** Ids are lower snake/kebab case so they are safe in URLs, file names and YAML keys. */
export const Id = z.string().regex(/^[a-z0-9][a-z0-9_.-]*$/i, 'Use letters, digits, _ . or - (no spaces).');
export const Value = z.union([z.boolean(), z.number(), z.string()]);
export const Square = z.tuple([z.number().int().min(0), z.number().int().min(0)]);
export const Facing = z.enum(['up', 'down', 'left', 'right']);
export const QuestStatus = z.enum(['hidden', 'available', 'active', 'done', 'failed']);

export const FlagTest = z.object({
	flag: z.string(),
	is: Value.optional(),
	not: Value.optional(),
	gte: z.number().optional(),
	lte: z.number().optional(),
	in: z.array(Value).optional()
});

export const Condition: z.ZodType<ConditionT> = z.lazy(() =>
	z.union([
		z.object({ all: z.array(Condition) }),
		z.object({ any: z.array(Condition) }),
		z.object({ none: z.array(Condition) }),
		z.object({ quest: z.string(), is: QuestStatus }),
		z.object({ party_has: z.string() }),
		z.object({ script: z.string(), args: z.record(z.string(), Value).optional() }).strict(),
		FlagTest
	])
) as z.ZodType<ConditionT>;

export const Effect: z.ZodType<EffectT> = z.lazy(() =>
	z.union([
		z.object({ set: z.record(z.string(), Value) }).strict(),
		z.object({ add: z.record(z.string(), z.number()) }).strict(),
		z.object({ quest: z.record(z.string(), QuestStatus) }).strict(),
		z.object({ cutscene: z.string() }).strict(),
		z.object({ offer: z.string() }).strict(),
		z.object({ battle: z.string() }).strict(),
		z.object({ map: z.string() }).strict(),
		z.object({
			check: z.object({ skill: z.string(), dc: z.number().int(), on_success: z.array(Effect), on_fail: z.array(Effect) })
		}).strict(),
		z.object({ script: z.object({ id: z.string(), args: z.record(z.string(), Value).optional() }) }).strict()
	])
) as z.ZodType<EffectT>;

export const FlagDef = z.object({
	type: z.enum(['bool', 'int', 'enum']),
	default: Value,
	values: z.array(z.string()).optional(),
	about: z.string()
});

export const Look = z.object({
	color: z.string().regex(/^#[0-9a-fA-F]{3,8}$/),
	shape: z.enum(['circle', 'diamond', 'square', 'hex']),
	art: z.string().optional(),
	sprite: z.string().optional()
});
