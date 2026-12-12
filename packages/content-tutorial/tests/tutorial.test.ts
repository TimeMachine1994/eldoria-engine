import { describe, expect, it } from 'vitest';
import { encounterContext, validateCampaign } from '@eldoria/schema';
import { buildEncounter } from '@eldoria/engine/campaign/encounter';
import { startingBag, suggestedParty } from '@eldoria/engine/rpg/character';
import { autoBattle } from '@eldoria/engine/rules/ai';
import { TUTORIAL } from '../src';

describe('Learn to play', () => {
	it('passes every campaign check', () => {
		expect(validateCampaign(TUTORIAL)).toEqual([]);
	});

	it('every drill is winnable by the suggested party, even played by the computer, on Normal', { timeout: 60_000 }, () => {
		const ctx = encounterContext(TUTORIAL);
		for (const enc of TUTORIAL.encounters) {
			let wins = 0;
			for (let seed = 1; seed <= 10; seed++) {
				const members = suggestedParty();
				const b = buildEncounter(ctx, enc, { party: { mode: 'custom', members, bag: startingBag(members) }, difficulty: 'normal', seed });
				if (autoBattle(b) === 'haterades') wins++;
			}
			expect(wins, enc.id).toBeGreaterThanOrEqual(9);
		}
	});
});
