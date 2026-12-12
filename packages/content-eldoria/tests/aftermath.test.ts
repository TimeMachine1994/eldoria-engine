import { describe, expect, it } from 'vitest';
import { encounterContext, toStory, toWorld } from '@eldoria/schema';
import { encounterAftermath, openEncounter } from '@eldoria/engine/campaign/play';
import { battleAftermath } from '@eldoria/engine/rpg/aftermath';
import { openFieldBattle } from '@eldoria/engine/rpg/battles';
import { Session, newGameState } from '@eldoria/engine/rpg/session';
import { startingBag, suggestedParty } from '@eldoria/engine/rpg/character';
import { autoBattle } from '@eldoria/engine/rules/ai';
import type { Outcome } from '@eldoria/engine/rules/battle';
import { withWorldFlags } from '@eldoria/engine/world/load';
import { ELDORIA } from '../src';

const world = toWorld(ELDORIA);
const story = withWorldFlags(toStory(ELDORIA), world);
const ctx = encounterContext(ELDORIA);
const fresh = (seed: number) => {
	const members = suggestedParty();
	return new Session(newGameState(story, { seed, party: { mode: 'custom', members, bag: startingBag(members) } }), story);
};

describe('the generic encounter path plays like the reference path', () => {
	for (const id of ['gravewatch_ford', 'gravewatch_crypt', 'owl_roost']) {
		it(id, () => {
			for (const seed of [1, 2, 3, 4]) {
				const a = fresh(seed);
				const b = fresh(seed);
				const enc = ELDORIA.encounters.find((e) => e.id === id)!;
				const ba = openFieldBattle(a, id);
				const bb = openEncounter(b, ctx, enc);
				expect(bb.snapshot()).toBe(ba.snapshot());
				const out = autoBattle(ba) as Outcome;
				expect(autoBattle(bb)).toBe(out);
				const ra = battleAftermath(a.state, story, world, id, out, ba);
				const rb = encounterAftermath(b.state, story, world, enc, out, bb);
				expect(rb.won).toBe(ra.won);
				expect(rb.state).toEqual(ra.state);
				expect(rb.headline).toBe(ra.headline);
			}
		});
	}
});
