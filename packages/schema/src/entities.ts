import type { z } from 'zod';
import { FlagDef } from './common';
import { Choice, Cutscene, Quest, StoryMap } from './story';
import { DialogueTree, FieldMap, Npc } from './world';
import { BattleMap, Encounter, Monster } from './battle';
import { Item, Shop } from './items';
import { AssetRef, CampTalk, CodexEntry, DisclosureStep, Meta, Script, type EntityKind } from './campaign';
import { z as zod } from 'zod';

/** The schema for one row of each entity collection (what the studio saves one at a time). */
export const ENTITY_SCHEMAS: Record<EntityKind, z.ZodType> = {
	quests: Quest,
	choices: Choice,
	cutscenes: Cutscene,
	storyMaps: StoryMap,
	npcs: Npc,
	dialogues: DialogueTree,
	fieldMaps: FieldMap,
	battleMaps: BattleMap,
	monsters: Monster,
	premadeHeroes: Monster,
	encounters: Encounter,
	items: Item,
	shops: Shop,
	campTalks: CampTalk,
	codex: CodexEntry,
	scripts: Script,
	assets: AssetRef,
	disclosure: DisclosureStep
};

/** Parts of a campaign that are one object, not a collection. */
export const SINGLETON_SCHEMAS = {
	meta: Meta,
	flags: zod.record(zod.string(), FlagDef),
	fieldFlags: zod.record(zod.string(), FlagDef)
} as const;
export type SingletonKind = keyof typeof SINGLETON_SCHEMAS;
export const SINGLETON_KINDS = Object.keys(SINGLETON_SCHEMAS) as SingletonKind[];

/** Plain-language names for the studio navigation, in the order the studio lists them. */
export const KIND_LABELS: Record<EntityKind | SingletonKind, string> = {
	meta: 'Overview',
	fieldMaps: 'Field maps',
	battleMaps: 'Battle maps',
	encounters: 'Encounters',
	quests: 'Quests',
	flags: 'Story flags',
	fieldFlags: 'Field flags',
	choices: 'Choices',
	dialogues: 'Dialogue',
	cutscenes: 'Cutscenes',
	storyMaps: 'Battle story',
	npcs: 'Cast',
	premadeHeroes: 'Premade heroes',
	monsters: 'Bestiary',
	items: 'Items',
	shops: 'Shops',
	campTalks: 'Camp talks',
	codex: 'Encyclopedia',
	scripts: 'Scripts',
	assets: 'Assets',
	disclosure: 'Tutorial steps'
};
