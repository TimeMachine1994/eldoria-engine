import { z } from 'zod';
import { TERRAINS } from '@eldoria/engine/world/types';
import { Condition, Effect, Facing, Id, Look, Value } from './common';

const Terrain = z.enum(TERRAINS as [string, ...string[]]);
const Pos = { x: z.number().int().min(0), y: z.number().int().min(0) };

export const ObjectKind = z.enum(['sign', 'chest', 'shrine', 'shop', 'camp', 'inn']);

export const FieldMap = z.object({
	id: Id,
	title: z.string(),
	legend: z.record(z.string().length(1), Terrain).optional(),
	tiles: z.array(z.string()).min(1),
	spawns: z.array(z.object({ id: Id, ...Pos, facing: Facing })),
	exits: z.array(z.object({ id: Id, ...Pos, to: z.string(), spawn: z.string() })),
	npcs: z.array(
		z.object({
			id: Id,
			...Pos,
			npc: z.string(),
			facing: Facing.optional(),
			when: Condition.optional(),
			wander: z.number().int().min(0).optional(),
			dialogue: z.string().optional()
		})
	),
	objects: z.array(
		z.object({
			id: Id,
			...Pos,
			kind: ObjectKind,
			name: z.string(),
			when: Condition.optional(),
			text: z.string().optional(),
			flag: z.string().optional(),
			loot: z.object({ gold: z.number().int().optional(), items: z.record(z.string(), z.number().int()).optional() }).optional(),
			ref: z.string().optional(),
			label: z.boolean().optional()
		})
	),
	triggers: z.array(
		z.object({ id: Id, ...Pos, battle: z.string(), when: Condition.optional(), once: z.boolean().optional(), on_win: z.array(Effect).optional() })
	)
});

export const Npc = z.object({
	id: Id,
	name: z.string(),
	look: Look,
	home: z.string(),
	bio: z.string(),
	codex: z.string()
});

const MemoryTest = z.object({
	memory: z.enum(['met', 'standing', 'lastPlace']),
	is: Value.optional(),
	not: Value.optional(),
	gte: z.number().optional(),
	lte: z.number().optional(),
	in: z.array(Value).optional()
});

export type DialogueConditionT =
	| { all: DialogueConditionT[] }
	| { any: DialogueConditionT[] }
	| { none: DialogueConditionT[] }
	| z.infer<typeof MemoryTest>
	| { seen: string }
	| { here: string }
	| z.infer<typeof Condition>;

export const DialogueCondition: z.ZodType<DialogueConditionT> = z.lazy(() =>
	z.union([
		z.object({ all: z.array(DialogueCondition) }),
		z.object({ any: z.array(DialogueCondition) }),
		z.object({ none: z.array(DialogueCondition) }),
		MemoryTest,
		z.object({ seen: z.string() }),
		z.object({ here: z.string() }),
		Condition
	])
) as z.ZodType<DialogueConditionT>;

const Opens = z.object({ shop: z.string().optional(), respec: z.string().optional() });

export const DialogueTree = z.object({
	id: Id,
	npc: z.string(),
	nodes: z.array(
		z.object({
			id: Id,
			root: z.boolean().optional(),
			when: DialogueCondition.optional(),
			once: z.boolean().optional(),
			lines: z.array(z.union([z.string(), z.object({ text: z.string(), when: DialogueCondition.optional(), once: z.boolean().optional() })])),
			choice: z.string().optional(),
			after: z
				.record(
					z.string(),
					z.object({
						goto: z.string().optional(),
						end: z.boolean().optional(),
						standing: z.number().optional(),
						effects: z.array(Effect).optional(),
						opens: Opens.optional()
					})
				)
				.optional(),
			options: z
				.array(
					z.object({
						id: z.string().optional(),
						text: z.string(),
						when: DialogueCondition.optional(),
						goto: z.string().optional(),
						end: z.boolean().optional(),
						effects: z.array(Effect).optional(),
						standing: z.number().optional(),
						opens: Opens.optional(),
						once: z.boolean().optional()
					})
				)
				.optional()
		})
	)
});
