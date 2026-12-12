/**
 * Progressive disclosure: which HUD controls a learning player sees, and what unlocks the rest. A control
 * appears the first time the game reaches the moment it is for, with one short coach line, instead of all
 * thirteen buttons on the first turn. Players with the tutorial off (or "Show all controls") see everything.
 * Pure data and functions; the host keeps the unlocked list in the save (GameState.tutorial.unlocked).
 */

export interface Feature {
  id: string;
  /** Game events (battle and field) that unlock it. */
  on: string[];
  /** The coach line shown once when it unlocks (at most 140 characters). */
  coach: string;
}

export const FEATURES: Feature[] = [
  { id: 'battle.step', on: ['battle:moved'], coach: 'The 5 ft pip: a 5-foot step never provokes, and you can still attack after it.' },
  { id: 'battle.acts', on: ['battle:attacked', 'battle:act'], coach: 'Pick what a tap on a foe uses here: each weapon, spell or flask, with its reach and damage.' },
  { id: 'battle.details', on: ['battle:attacked'], coach: 'Tactics → Detailed shows every modifier behind the odds.' },
  { id: 'battle.withdraw', on: ['battle:aoo-warned'], coach: 'Tactics → Withdraw: leave a threatened square without provoking, at the cost of your whole turn.' },
  { id: 'battle.avoidAoO', on: ['battle:aoo-warned'], coach: 'Tactics → Avoid AoO routes your moves round threatened squares where it can.' },
  { id: 'battle.fullAttack', on: ['battle:won'], coach: 'Full attack: stand still to swing more than once when your hero can.' },
  { id: 'battle.auto', on: ['battle:won'], coach: 'Tactics → Auto turn lets the computer play this hero for one turn.' },
];

export const ALL_FEATURES = FEATURES.map((f) => f.id);

/** The features an event unlocks that are not unlocked yet, in list order. */
export function unlocksFor(event: string, unlocked: readonly string[]): Feature[] {
  return FEATURES.filter((f) => f.on.includes(event) && !unlocked.includes(f.id));
}

/** Can the player see this control? Everything shows unless the player is learning. */
export function canSee(feature: string, learning: boolean, unlocked: readonly string[]): boolean {
  return !learning || !FEATURES.some((f) => f.id === feature) || unlocked.includes(feature);
}
