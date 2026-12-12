/**
 * Views of a campaign in the shapes the engine's loaders produced from YAML (Story, World), so the engine runs a
 * campaign document unchanged, and conversions between the schema's monster blocks and the engine's UnitDef.
 */
import type { Story } from '@eldoria/engine/story/types';
import type { EncounterContext } from '@eldoria/engine/campaign/encounter';
import type { World, WorldMap } from '@eldoria/engine/world/types';
import type { UnitDef, Attack as EngineAttack } from '@eldoria/engine/rules/units';
import { parseCrit, parseDice, type CritSpec, type DiceExpr } from '@eldoria/engine/rules/dice';
import type { z } from 'zod';
import type { Campaign } from './campaign';
import type { Attack, Monster } from './battle';

export function toStory(c: Campaign): Story {
	return { flags: { ...c.flags }, choices: c.choices, quests: c.quests, cutscenes: c.cutscenes, maps: c.storyMaps } as Story;
}

export function toWorld(c: Campaign): World {
	const maps: Record<string, WorldMap> = {};
	for (const m of c.fieldMaps) maps[m.id] = m as WorldMap;
	return {
		maps,
		npcs: Object.fromEntries(c.npcs.map((n) => [n.id, n])),
		dialogues: Object.fromEntries(c.dialogues.map((d) => [d.id, d])),
		flags: { ...c.fieldFlags }
	} as World;
}

export const diceText = (d: DiceExpr): string => `${d.count}d${d.sides}${d.mod ? (d.mod > 0 ? `+${d.mod}` : `${d.mod}`) : ''}`;
export const critText = (c: CritSpec): string => (c.threat < 20 ? `${c.threat}-20/x${c.mult}` : `x${c.mult}`);

type AttackT = z.infer<typeof Attack>;
type MonsterT = z.infer<typeof Monster>;

function attackToEngine(a: AttackT): EngineAttack {
	const { dice, crit, paralysis, ...rest } = a;
	return {
		...rest,
		dice: parseDice(dice),
		crit: parseCrit(crit),
		...(paralysis ? { paralysis: { ...paralysis, duration: parseDice(paralysis.duration) } } : {})
	};
}

function attackFromEngine(a: EngineAttack): AttackT {
	const { dice, crit, paralysis, power: _power, ...rest } = a;
	return {
		...rest,
		dice: diceText(dice),
		crit: critText(crit),
		...(paralysis ? { paralysis: { ...paralysis, duration: diceText(paralysis.duration) } } : {})
	};
}

/** A schema monster as an engine UnitDef with the given battle id, name and short label. */
export function monsterToUnit(m: MonsterT, id = m.id, name = m.name, short = m.short): UnitDef {
	const { attacks, fullAttack, sneakAttack, despair, ...rest } = m;
	return {
		...rest,
		id,
		name,
		short,
		attacks: attacks.map(attackToEngine),
		...(fullAttack ? { fullAttack: fullAttack.map(attackToEngine) } : {}),
		...(sneakAttack ? { sneakAttack: parseDice(sneakAttack) } : {}),
		...(despair ? { despair: { dc: despair.dc, duration: parseDice(despair.duration) } } : {})
	} as UnitDef;
}

/** An engine stat block as a schema monster. */
export function unitToMonster(u: Omit<UnitDef, 'id' | 'name' | 'short'> & Partial<Pick<UnitDef, 'id' | 'name' | 'short'>>, id: string, name: string, short: string): MonsterT {
	const { attacks, fullAttack, sneakAttack, despair, supports: _supports, maxHp: _maxHp, ...rest } = u as UnitDef;
	return {
		...rest,
		id,
		name,
		short,
		attacks: attacks.map(attackFromEngine),
		...(fullAttack ? { fullAttack: fullAttack.map(attackFromEngine) } : {}),
		...(sneakAttack ? { sneakAttack: diceText(sneakAttack) } : {}),
		...(despair ? { despair: { dc: despair.dc, duration: diceText(despair.duration) } } : {})
	} as MonsterT;
}

/** What the engine's encounter builder needs from a campaign: monsters and battle maps by id. */
export function encounterContext(c: Campaign): EncounterContext {
	const monsters = new Map([...c.monsters, ...c.premadeHeroes].map((m) => [m.id, m]));
	const maps = new Map(c.battleMaps.map((m) => [m.id, m]));
	return {
		monster(id) {
			const m = monsters.get(id);
			if (!m) throw new Error(`no monster "${id}"`);
			return monsterToUnit(m);
		},
		battleMap(id) {
			const m = maps.get(id);
			if (!m) throw new Error(`no battle map "${id}"`);
			return m;
		}
	};
}
