/**
 * Starting and finishing a campaign encounter during play: the data-driven versions of rpg/battles.ts
 * openFieldBattle and rpg/aftermath.ts battleAftermath, for campaigns other than the built-in Eldoria
 * (which keeps its reference code path, proven identical by content-eldoria's parity tests).
 */
import type { Battle, Outcome } from '../rules/battle';
import { fire } from '../story/engine';
import type { Story } from '../story/types';
import { afterBattle } from '../world/field';
import type { World } from '../world/types';
import { bondAfterWin, supportTable } from '../rpg/camp';
import { applyBattleResult, canLevelUp } from '../rpg/character';
import { partyHurt, REST_HINT } from '../rpg/rest';
import { Session } from '../rpg/session';
import type { GameState } from '../rpg/types';
import { buildEncounter, type EncounterContext, type EncounterOutcomeDef } from './encounter';
import type { BattleAftermath } from '../rpg/aftermath';

const DEFAULT_LOST = ['The party falls back and wakes nearby, hurt but alive.', 'Rest before you try again.'];

/** Fire the encounter's battle_start story events, then build the battle with a seed from the run. */
export function openEncounter(session: Session, ctx: EncounterContext, enc: EncounterOutcomeDef): Battle {
  const before = session.state.story.mapActions.length;
  if (enc.storyMap) session.update((st) => fire(session.story, st.story, enc.storyMap!, 'battle_start', () => session.d20()));
  return buildEncounter(ctx, enc, {
    party: session.state.party,
    difficulty: session.state.settings.difficulty,
    seed: session.battleSeed(),
    mapActions: session.state.story.mapActions.slice(before),
    supports: supportTable(session.state.party, session.state),
  });
}

/** XP, gold, victories, the 1 HP wake, story events, the field trigger's on_win, and the result lines. */
export function encounterAftermath(state: GameState, story: Story, world: World | null, enc: EncounterOutcomeDef, outcome: Outcome, battle: Battle): BattleAftermath {
  const won = outcome === 'haterades';
  const s = new Session(JSON.parse(JSON.stringify(state)) as GameState, story);
  let bonds: string[] = [];
  s.update((st) => {
    delete st.pendingBattle;
    applyBattleResult(st.party, battle.units);
    if (won) {
      st.victories[enc.id] = (st.victories[enc.id] ?? 0) + 1;
      for (const m of st.party.members) m.xp += enc.rewards.xpEach;
      const changes = bondAfterWin(st, battle.units.filter((u) => u.side === 'haterades').map((u) => u.id));
      bonds = changes.length <= 2 ? changes.map((b) => b.text) : [`${changes.length} pairs of heroes grew closer.`];
      if (enc.rewards.winFlag) st.story.flags[enc.rewards.winFlag] = true;
    }
    for (const m of st.party.members) m.hp = Math.max(1, m.hp);
    delete st.campedSinceFight;
    if (enc.storyMap) fire(story, st.story, enc.storyMap, won ? 'battle_won' : 'battle_lost', () => s.d20());
  });
  const lines: string[] = [];
  if (won) {
    if (enc.rewards.xpEach > 0) lines.push(`Each hero gains ${enc.rewards.xpEach} XP, fallen heroes too.`);
    if (enc.rewards.gold > 0) lines.push(`The party finds ${enc.rewards.gold} gp${enc.rewards.foundWhere ? ` ${enc.rewards.foundWhere}` : ''}.`);
    lines.push(...(enc.text?.won ?? []), ...bonds);
  } else lines.push(...(enc.text?.lost ?? DEFAULT_LOST));
  if (!s.state.restHintShown && partyHurt(s.state.party)) {
    lines.push(REST_HINT);
    s.update((st) => {
      st.restHintShown = true;
    });
  }
  let levelUp: string[] = [];
  if (won) {
    if (enc.rewards.gold > 0) s.addGold(enc.rewards.gold, `${enc.title} victory`);
    if (world) afterBattle(s, world, enc.id, true);
    levelUp = s.state.party.members.filter((m) => canLevelUp(m)).map((m) => m.name);
    if (levelUp.length) lines.push(`Ready to level up: ${levelUp.map((n) => n.split(' ')[0]).join(', ')}.`);
  }
  s.logLine(`${enc.title}: ${won ? 'victory' : 'defeat'} in round ${battle.round}.`);
  const headline = won ? (enc.text?.winHeadline ?? `${enc.title} is clear.`) : `The fight at ${enc.title} is lost.`;
  return { state: s.state, won, headline, lines, levelUp };
}
