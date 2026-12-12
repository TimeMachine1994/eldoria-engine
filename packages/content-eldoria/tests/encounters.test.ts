import { describe, expect, it } from 'vitest';
import { encounterContext } from '@eldoria/schema';
import { buildEncounter } from '@eldoria/engine/campaign/encounter';
import { startFieldBattle } from '@eldoria/engine/rpg/battles';
import { premadeParty, startingBag, suggestedParty } from '@eldoria/engine/rpg/character';
import { autoBattle } from '@eldoria/engine/rules/ai';
import { hash } from '@eldoria/engine/rules/battle';
import type { Party } from '@eldoria/engine/rpg/types';
import { ELDORIA } from '../src';

const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const ctx = encounterContext(ELDORIA);
const enc = (id: string) => ELDORIA.encounters.find((e) => e.id === id)!;
const custom = (): Party => {
	const members = suggestedParty();
	return { mode: 'custom', members, bag: startingBag(members) };
};
const premade = (n: number): Party => ({ mode: 'haterades', members: premadeParty().slice(0, n), bag: {} });
const parties: Array<[string, () => Party]> = [['custom', custom], ...[1, 2, 3, 4, 5, 6, 7].map((n) => [`premade ${n}`, () => premade(n)] as [string, () => Party])];
const DIFFS = ['story', 'normal', 'hard'] as const;
const ACTIONS: string[][] = [[], ['remove_forge_cart'], ['lethal_duel'], ['remove_forge_cart', 'lethal_duel']];

describe('data-driven encounters build the same battles as the old per-battle code', () => {
	for (const id of ['training', 'gravewatch_ford', 'gravewatch_crypt', 'market_duel', 'owl_roost']) {
		it(id, () => {
			for (const [pname, party] of parties)
				for (const d of DIFFS)
					for (const mapActions of id === 'market_duel' ? ACTIONS : [[]]) {
						const supports = pname === 'custom' ? { [party().members[0].id]: { [party().members[1].id]: 1 } } : undefined;
						const old = startFieldBattle(id, party(), d, 77, { mapActions, supports });
						const neu = buildEncounter(ctx, enc(id), { party: party(), difficulty: d, seed: 77, mapActions, supports });
						expect(neu.constructor.name, `${id} ${pname} ${d}`).toBe(old.constructor.name);
						expect(neu.snapshot(), `${id} ${pname} ${d} ${mapActions}`).toBe(old.snapshot());
						expect(plain(neu.setup), `${id} ${pname} ${d} setup`).toEqual(plain(old.setup));
						expect(neu.map.name).toBe(old.map.name);
					}
		});
	}

	it('plays to the same end (AI vs AI) for every encounter on Normal', () => {
		for (const id of ['training', 'gravewatch_ford', 'gravewatch_crypt', 'market_duel', 'owl_roost']) {
			const old = startFieldBattle(id, custom(), 'normal', 4242);
			const neu = buildEncounter(ctx, enc(id), { party: custom(), difficulty: 'normal', seed: 4242 });
			expect(autoBattle(neu), id).toBe(autoBattle(old));
			expect(hash(neu.snapshot()), id).toBe(hash(old.snapshot()));
		}
	});
});
