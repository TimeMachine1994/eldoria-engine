import { z } from 'zod';
import { Condition, Effect, Facing, Id, Square } from './common';

export const ChoiceOption = z.object({
	id: Id,
	text: z.string().min(1),
	when: Condition.optional(),
	effects: z.array(Effect),
	short_term: z.string(),
	long_term: z.string()
});

export const Choice = z.object({
	id: Id,
	title: z.string(),
	source: z.string(),
	when: Condition.optional(),
	prompt: z.string(),
	prompts: z.array(z.object({ when: Condition, text: z.string() })).optional(),
	options: z.array(ChoiceOption).min(1)
});

export const QuestGoal = z.object({ id: Id, when: Condition.optional(), text: z.string() });

export const Quest = z.object({
	id: Id,
	title: z.string(),
	source: z.string(),
	main: z.boolean().optional(),
	goals: z.array(QuestGoal).optional(),
	unlock_when: Condition.optional(),
	summary: z.string(),
	branches: z.array(z.string()).optional(),
	on_done: z.array(Effect).optional(),
	on_fail: z.array(Effect).optional(),
	later: z.boolean().optional()
});

const when = { when: Condition.optional() };
export const CutsceneLine = z.union([
	z.object({ stage: z.string(), ...when }).strict(),
	z.object({ say: z.object({ who: z.string(), text: z.string() }), ...when }).strict(),
	z.object({ do: z.array(Effect), ...when }).strict(),
	z.object({ choice: z.string(), ...when }).strict(),
	z.object({ move: z.object({ who: z.string(), to: Square.optional(), path: z.array(Square).optional(), wait: z.boolean().optional() }), ...when }).strict(),
	z.object({ face: z.object({ who: z.string(), to: z.string() }), ...when }).strict(),
	z.object({ camera: z.object({ to: z.union([z.string(), Square]), ms: z.number().optional() }), ...when }).strict(),
	z.object({ wait: z.number().min(0).max(5000), ...when }).strict(),
	z.object({ emote: z.object({ who: z.string(), icon: z.string() }), ...when }).strict(),
	z.object({ flash: z.string(), ...when }).strict()
]);

export const Cutscene = z.object({
	id: Id,
	title: z.string(),
	source: z.string(),
	location: z.string(),
	when: Condition.optional(),
	cast: z.array(z.string()),
	staged: z.boolean().optional(),
	map: z.string().optional(),
	enter: z.array(z.object({ who: z.string(), at: Square, facing: Facing.optional() })).optional(),
	lines: z.array(CutsceneLine)
});

export const TriggerEvent = z.enum(['battle_start', 'round_start', 'unit_enters_zone', 'foe_defeated', 'battle_won', 'battle_lost']);

export const MapTrigger = z.object({
	id: Id,
	on: TriggerEvent,
	round: z.number().int().optional(),
	target: z.string().optional(),
	when: Condition.optional(),
	once: z.boolean().optional(),
	do: z.array(Effect)
});

/** The story side of a battle: designer notes and the triggers that fire on battle events. */
export const StoryMap = z.object({
	id: Id,
	title: z.string(),
	source: z.string(),
	art_ref: z.string(),
	size: z.tuple([z.number().int(), z.number().int()]),
	weather: z.string(),
	features: z.array(z.object({ id: z.string(), terrain: z.string(), behaviour: z.string(), homebrew: z.boolean().optional() })),
	foes: z.array(z.object({ id: z.string(), count: z.string(), notes: z.string().optional() })),
	objectives: z.object({ win: z.array(z.string()), bonus: z.array(z.string()).optional() }),
	triggers: z.array(MapTrigger)
});

/** A given/when/then story test (story/tests/*.yaml), kept with the campaign so GMs can check their logic. */
export const StoryTest = z.object({
	name: z.string(),
	given: z.record(z.string(), z.unknown()).optional(),
	when: z.array(z.record(z.string(), z.unknown())).optional(),
	then: z.record(z.string(), z.unknown())
});
