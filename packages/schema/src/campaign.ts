import { z } from 'zod';
import { FlagDef, Id } from './common';
import { Choice, Cutscene, Quest, StoryMap, StoryTest } from './story';
import { DialogueTree, FieldMap, Npc } from './world';
import { BattleMap, Encounter, Monster } from './battle';
import { Item, Shop } from './items';

/** The current campaign document version. Bump it and add a step to MIGRATIONS (migrate.ts) when the shape changes. */
export const SCHEMA_VERSION = 1;

export const CampTalk = z.object({
	id: Id,
	party: z.enum(['custom', 'haterades']),
	pair: z.tuple([z.string(), z.string()]),
	ranks: z.object({
		C: z.array(z.object({ by: z.string(), text: z.string() })),
		B: z.array(z.object({ by: z.string(), text: z.string() })),
		A: z.array(z.object({ by: z.string(), text: z.string() }))
	})
});

/** GM code that runs in the QuickJS sandbox. It can only return effects (see packages/sandbox). */
export const Script = z.object({
	id: Id,
	name: z.string(),
	source: z.string().max(20_000),
	hooks: z.array(z.enum(['condition', 'effect', 'onBattleStart', 'onRoundStart', 'onUnitDefeated', 'onUnitEntersZone', 'checkWin', 'ai'])),
	description: z.string().default('')
});

export const AssetRef = z.object({
	id: Id,
	kind: z.enum(['sprite', 'portrait', 'painting', 'tileset', 'cover', 'audio']),
	/** A built-in pack path ("eldoria:sprites/ghoul.png") or an uploaded Blob URL. */
	url: z.string(),
	width: z.number().int().positive().optional(),
	height: z.number().int().positive().optional(),
	meta: z.record(z.string(), z.unknown()).default({})
});

export const CodexEntry = z.object({
	id: z.string(),
	tab: z.enum(['people', 'places', 'monsters', 'lore']),
	title: z.string(),
	body: z.string()
});

/** A step of progressive disclosure: when `when` first holds, these UI features unlock and the coach mark shows. */
export const DisclosureStep = z.object({
	id: Id,
	unlocks: z.array(z.string()).min(1),
	coach: z.string().max(140).optional(),
	target: z.string().optional(),
	when: z.string()
});

export const Meta = z.object({
	id: Id,
	title: z.string().min(1).max(80),
	blurb: z.string().max(500).default(''),
	author: z.string().default(''),
	cover: z.string().optional(),
	start: z.object({ map: z.string(), spawn: z.string().optional() }),
	party: z.object({
		modes: z.array(z.enum(['custom', 'haterades'])).min(1),
		size: z.number().int().min(1).max(8).default(4)
	}),
	/** The new-game opening: a training encounter and class choice before the field. */
	prologue: z.object({ training: z.string().optional() }).optional(),
	difficulties: z.array(z.enum(['story', 'normal', 'hard'])).default(['story', 'normal', 'hard'])
});

export const Campaign = z.object({
	schemaVersion: z.literal(SCHEMA_VERSION),
	meta: Meta,
	flags: z.record(z.string(), FlagDef),
	quests: z.array(Quest),
	choices: z.array(Choice),
	cutscenes: z.array(Cutscene),
	storyMaps: z.array(StoryMap),
	storyTests: z.array(StoryTest).default([]),
	npcs: z.array(Npc),
	dialogues: z.array(DialogueTree),
	fieldMaps: z.array(FieldMap),
	/** Field-only flags (the old world/flags.yaml); merged into flags at load. */
	fieldFlags: z.record(z.string(), FlagDef).default({}),
	battleMaps: z.array(BattleMap),
	monsters: z.array(Monster),
	premadeHeroes: z.array(Monster).default([]),
	encounters: z.array(Encounter),
	items: z.array(Item),
	shops: z.array(Shop),
	campTalks: z.array(CampTalk).default([]),
	codex: z.array(CodexEntry).default([]),
	scripts: z.array(Script).default([]),
	assets: z.array(AssetRef).default([]),
	disclosure: z.array(DisclosureStep).default([])
});

export type Campaign = z.infer<typeof Campaign>;
export type CampaignInput = z.input<typeof Campaign>;

/** Entity collections that hold arrays of things with ids (what the studio edits one row at a time). */
export const ENTITY_KINDS = [
	'quests',
	'choices',
	'cutscenes',
	'storyMaps',
	'npcs',
	'dialogues',
	'fieldMaps',
	'battleMaps',
	'monsters',
	'premadeHeroes',
	'encounters',
	'items',
	'shops',
	'campTalks',
	'codex',
	'scripts',
	'assets',
	'disclosure'
] as const;
export type EntityKind = (typeof ENTITY_KINDS)[number];
