/**
 * Data-driven battles. An encounter (the campaign schema's Encounter, packages/schema/src/battle.ts) says which map,
 * which heroes and foes stand where, how foes scale with party size and difficulty, and any special rules. This file
 * turns one into a Battle. It replaces the per-battle code in rpg/battles.ts and rpg/arenas.ts; the content-eldoria
 * parity test checks that every Eldoria encounter builds the same battle the old code built.
 */
import { Battle, type Setup } from '../rules/battle';
import { GridMap } from '../rules/grid';
import type { UnitDef } from '../rules/units';
import { DuelBattle, duelLead, withSupports } from '../rpg/arenas';
import { partyUnitDefs } from '../rpg/character';
import type { Party, Settings } from '../rpg/types';

export type Difficulty = Settings['difficulty'];
type ByDifficulty<T> = Partial<Record<Difficulty, T>>;
type Square = [number, number];

export interface FoeTuning {
  hp?: number;
  ac?: number;
  flatFootedAc?: number;
  damageReduction?: number;
  attackBonus?: number;
  attackBonusAdd?: number;
  dmgMod?: number;
}

export interface EncounterFoe {
  id: string;
  monster: string;
  name?: string;
  short?: string;
  at: Square;
  tuning?: ByDifficulty<FoeTuning>;
  hpScale?: { basePartySize: number; power: 1 | 2; powerByDifficulty?: ByDifficulty<1 | 2>; mul?: ByDifficulty<number>; min: number };
}

export interface EncounterDef {
  id: string;
  title: string;
  map: string;
  mapEdits?: Array<{ at: Square; to: string; whenMapAction: string }>;
  party: { who: 'all' | 'lead'; squares: Square[] };
  foes: EncounterFoe[];
  foeCount?: { basePartySize: number; mul?: ByDifficulty<number>; add?: ByDifficulty<number> };
  rules?: { roundLimit?: number; lethalWhenMapAction?: string };
}

export interface EncounterContext {
  /** A monster stat block by id (id, name and short are replaced per foe). */
  monster(id: string): UnitDef;
  /** A battle map by id. */
  battleMap(id: string): { name: string; rows: string[] };
}

export interface EncounterOpts {
  party: Party;
  difficulty: Difficulty;
  seed: number;
  mapActions?: readonly string[];
  supports?: Record<string, Record<string, number>>;
}

/** How many of the listed foes come for a party of this size on this difficulty. */
export function foeCountFor(enc: EncounterDef, partySize: number, difficulty: Difficulty): number {
  const fc = enc.foeCount;
  const total = enc.foes.length;
  if (!fc) return total;
  const base = Math.round((total * partySize) / fc.basePartySize);
  let n = base;
  const mul = fc.mul?.[difficulty];
  if (mul !== undefined) n = Math.round(n * mul);
  n += fc.add?.[difficulty] ?? 0;
  return Math.max(1, Math.min(total, n));
}

/** One foe's stat block for this party size and difficulty. */
export function foeUnit(ctx: EncounterContext, foe: EncounterFoe, partySize: number, difficulty: Difficulty): UnitDef {
  const base = ctx.monster(foe.monster);
  const def: UnitDef = { ...base, id: foe.id, name: foe.name ?? base.name, short: foe.short ?? base.short };
  const s = foe.hpScale;
  if (s) {
    const share = Math.min(s.basePartySize, Math.max(1, partySize)) / s.basePartySize;
    const power = s.powerByDifficulty?.[difficulty] ?? s.power;
    def.hp = Math.max(s.min, Math.round(base.hp * share ** power * (s.mul?.[difficulty] ?? 1)));
  }
  const t = foe.tuning?.[difficulty];
  if (!t) return def;
  if (t.hp !== undefined) def.hp = t.hp;
  if (t.ac !== undefined) def.ac = t.ac;
  if (t.flatFootedAc !== undefined) def.flatFootedAc = t.flatFootedAc;
  if (t.damageReduction !== undefined) def.damageReduction = t.damageReduction;
  const tuneAttack = <A extends { bonus: number; dmgMod: number }>(a: A): A => ({
    ...a,
    ...(t.attackBonus !== undefined ? { bonus: t.attackBonus } : {}),
    ...(t.attackBonusAdd !== undefined ? { bonus: (t.attackBonus ?? a.bonus) + t.attackBonusAdd } : {}),
    ...(t.dmgMod !== undefined ? { dmgMod: t.dmgMod } : {}),
  });
  if (t.attackBonus !== undefined || t.attackBonusAdd !== undefined || t.dmgMod !== undefined) {
    def.attacks = def.attacks.map(tuneAttack);
    if (def.fullAttack && (t.attackBonus !== undefined || t.attackBonusAdd !== undefined)) def.fullAttack = def.fullAttack.map(tuneAttack);
  }
  return def;
}

/** The battle map with the edits whose story map action has happened. */
export function encounterMap(ctx: EncounterContext, enc: EncounterDef, mapActions: readonly string[] = []): GridMap {
  const m = ctx.battleMap(enc.map);
  const rows = m.rows.map((r) => r.split(''));
  for (const e of enc.mapEdits ?? []) if (mapActions.includes(e.whenMapAction)) rows[e.at[1]][e.at[0]] = e.to;
  return new GridMap(m.name, rows.map((r) => r.join('')));
}

/** Who stands where at the start. Throws when every hero is down. */
export function encounterSetup(ctx: EncounterContext, enc: EncounterDef, party: Party, difficulty: Difficulty): Setup[] {
  const pos = ([x, y]: Square) => ({ x, y });
  const setup: Setup[] = [];
  if (enc.party.who === 'lead') {
    setup.push({ def: partyUnitDefs(party)[duelLead(party)], pos: pos(enc.party.squares[0]) });
  } else {
    const heroes = partyUnitDefs(party).filter((_, i) => party.members[i].hp > 0);
    if (!heroes.length) throw new Error('every hero is down: rest at a camp first');
    heroes.slice(0, enc.party.squares.length).forEach((def, i) => setup.push({ def, pos: pos(enc.party.squares[i]) }));
  }
  const size = party.members.length;
  for (const f of enc.foes.slice(0, foeCountFor(enc, size, difficulty))) setup.push({ def: foeUnit(ctx, f, size, difficulty), pos: pos(f.at) });
  return setup;
}

/** Build the battle for an encounter. A round limit makes a duel (judged on hit points when time runs out). */
export function buildEncounter(ctx: EncounterContext, enc: EncounterDef, o: EncounterOpts): Battle {
  const actions = o.mapActions ?? [];
  const map = encounterMap(ctx, enc, actions);
  const setup = encounterSetup(ctx, enc, o.party, o.difficulty);
  const limit = enc.rules?.roundLimit;
  if (limit) {
    const lethal = !!enc.rules?.lethalWhenMapAction && actions.includes(enc.rules.lethalWhenMapAction);
    const forgeCart = !(enc.mapEdits ?? []).some((e) => actions.includes(e.whenMapAction));
    return new DuelBattle(map, setup, o.seed, { lethal, forgeCart }, limit);
  }
  return new Battle(map, enc.party.who === 'all' ? withSupports(setup, o.supports) : setup, o.seed);
}

/** What an encounter pays and says, for the result window (the schema's Encounter has these). */
export interface EncounterOutcomeDef extends EncounterDef {
  rewards: { xpEach: number; gold: number; foundWhere?: string; winFlag?: string };
  text?: { winHeadline?: string; won?: string[]; lost?: string[] };
  storyMap?: string;
}
