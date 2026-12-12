<!--
	An encounter: pick the battle map, place party squares and foes on it, set rewards, then Simulate: 50 seeded
	computer-vs-computer fights per difficulty with the suggested party show whether the fight is fair before anyone
	plays it.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import TileGrid, { type Marker } from './TileGrid.svelte';
	import { BATTLE_SWATCHES } from './terrain';
	import type { Campaign } from '@eldoria/schema';

	type Sq = [number, number];
	interface EncT {
		id: string;
		title: string;
		map: string;
		party: { who?: 'all' | 'lead'; squares: Sq[] };
		foes: Array<{ id: string; monster: string; at: Sq; short?: string }>;
		foeCount?: { basePartySize: number };
		rewards: { xpEach: number; gold: number; foundWhere?: string; winFlag?: string };
		storyMap?: string;
	}
	interface Props {
		value: EncT;
		onChange: () => void;
		maps: Array<{ id: string; name: string; rows: string[] }>;
		monsters: Array<{ id: string; name: string }>;
		storyMaps: string[];
		campaign: () => Promise<Campaign | null>;
	}
	let { value = $bindable(), onChange, maps, monsters, storyMaps, campaign }: Props = $props();
	let place = $state<'party' | 'foe' | null>(null);
	let monster = $state(untrack(() => monsters[0]?.id ?? ''));
	let sim = $state<{ running: boolean; rows: Array<{ d: string; wins: number; n: number; rounds: number }>; error?: string }>({ running: false, rows: [] });

	const map = $derived(maps.find((m) => m.id === value.map));
	let rows = $state<string[]>([]);
	$effect(() => {
		rows = map ? [...map.rows] : [];
	});
	const markers = $derived<Marker[]>([
		...value.party.squares.map(([x, y], i) => ({ id: `p${i}`, x, y, label: `P${i + 1}`, color: '#2f6fd6', kind: 'party' })),
		...value.foes.map((f) => ({ id: f.id, x: f.at[0], y: f.at[1], label: f.short ?? f.id, color: '#c0362a', kind: 'foe' }))
	]);
	function move(m: Marker, x: number, y: number) {
		if (m.kind === 'party') value.party.squares[Number(m.id.slice(1))] = [x, y];
		else {
			const f = value.foes.find((q) => q.id === m.id);
			if (f) f.at = [x, y];
		}
		onChange();
	}
	function click(x: number, y: number): boolean {
		if (!place) return true;
		const taken = markers.some((m) => m.x === x && m.y === y);
		if (taken) return true;
		if (place === 'party') value.party.squares = [...value.party.squares, [x, y]];
		else {
			let n = value.foes.length + 1;
			while (value.foes.some((f) => f.id === `${monster}${n}`)) n++;
			value.foes = [...value.foes, { id: `${monster}${n}`, monster, at: [x, y], short: `${monster[0]?.toUpperCase() ?? 'F'}${n}` }];
		}
		onChange();
		return true;
	}
	function removeLast(kind: 'party' | 'foe') {
		if (kind === 'party') value.party.squares = value.party.squares.slice(0, -1);
		else value.foes = value.foes.slice(0, -1);
		onChange();
	}

	async function simulate() {
		sim = { running: true, rows: [] };
		try {
			const doc = await campaign();
			if (!doc) throw new Error('Save and fix the problems first: the simulator uses the saved draft.');
			const [{ encounterContext }, { buildEncounter }, { suggestedParty, startingBag }, { autoBattle }] = await Promise.all([
				import('@eldoria/schema'),
				import('@eldoria/engine/campaign/encounter'),
				import('@eldoria/engine/rpg/character'),
				import('@eldoria/engine/rules/ai')
			]);
			const enc = doc.encounters.find((e) => e.id === value.id);
			if (!enc) throw new Error('Save this encounter first.');
			const ctx = encounterContext(doc);
			for (const d of ['story', 'normal', 'hard'] as const) {
				const row = { d, wins: 0, n: 0, rounds: 0 };
				sim.rows = [...sim.rows, row];
				for (let seed = 1; seed <= 50; seed++) {
					const members = suggestedParty();
					const b = buildEncounter(ctx, enc, { party: { mode: 'custom', members, bag: startingBag(members) }, difficulty: d, seed });
					if (autoBattle(b) === 'haterades') row.wins++;
					row.n++;
					row.rounds += b.round;
					if (seed % 5 === 0) {
						sim.rows = [...sim.rows.slice(0, -1), { ...row }];
						await new Promise((r) => setTimeout(r, 0));
					}
				}
				sim.rows = [...sim.rows.slice(0, -1), { ...row }];
			}
			sim.running = false;
		} catch (e) {
			sim = { running: false, rows: sim.rows, error: (e as Error).message };
		}
	}
</script>

<div class="cols">
	<div class="form">
		<label class="f"><span>Title</span><input bind:value={value.title} oninput={onChange} /></label>
		<label class="f"
			><span>Battle map</span>
			<select bind:value={value.map} onchange={onChange}>
				<option value="">Pick a map</option>
				{#each maps as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
			</select></label
		>
		<label class="f"
			><span>Who fights</span>
			<select bind:value={value.party.who} onchange={onChange}>
				<option value="all">Every standing hero</option>
				<option value="lead">Only the party lead (a duel)</option>
			</select></label
		>
		<label class="f"
			><span>Story triggers from</span>
			<select bind:value={value.storyMap} onchange={onChange}>
				<option value={undefined}>None</option>
				{#each storyMaps as s (s)}<option value={s}>{s}</option>{/each}
			</select></label
		>
		<div class="two">
			<label class="f"><span>XP per hero</span><input type="number" min="0" bind:value={value.rewards.xpEach} oninput={onChange} /></label>
			<label class="f"><span>Gold</span><input type="number" min="0" bind:value={value.rewards.gold} oninput={onChange} /></label>
		</div>
		<label class="check"
			><input
				type="checkbox"
				checked={!!value.foeCount}
				onchange={(e) => ((value.foeCount = e.currentTarget.checked ? { basePartySize: 7 } : undefined), onChange())}
			/> Fewer foes for smaller parties (balanced for 7 heroes)</label
		>

		<h3>Place</h3>
		<div class="place" role="radiogroup" aria-label="Place on the map">
			<button role="radio" aria-checked={place === 'party'} class:on={place === 'party'} onclick={() => (place = place === 'party' ? null : 'party')}>Party square</button>
			<button role="radio" aria-checked={place === 'foe'} class:on={place === 'foe'} onclick={() => (place = place === 'foe' ? null : 'foe')}>Foe</button>
			<select bind:value={monster} aria-label="Foe to place">
				{#each monsters as m (m.id)}<option value={m.id}>{m.name}</option>{/each}
			</select>
		</div>
		<p class="dim small">{place ? 'Click an empty square to place. Click the button again to stop.' : 'Drag markers to move them.'}</p>
		<div class="place">
			<button onclick={() => removeLast('party')} disabled={value.party.squares.length <= 1}>Remove last party square</button>
			<button onclick={() => removeLast('foe')} disabled={!value.foes.length}>Remove last foe</button>
		</div>

		<h3>Balance</h3>
		<button class="sim" onclick={simulate} disabled={sim.running}>{sim.running ? 'Simulating…' : 'Simulate 150 fights'}</button>
		{#if sim.rows.length}
			<table>
				<thead><tr><th>Difficulty</th><th>Party wins</th><th>Avg. rounds</th></tr></thead>
				<tbody>
					{#each sim.rows as r (r.d)}
						<tr><td>{r.d}</td><td><b>{r.n ? Math.round((100 * r.wins) / r.n) : 0}%</b> <span class="dim">({r.wins}/{r.n})</span></td><td>{r.n ? (r.rounds / r.n).toFixed(1) : '…'}</td></tr>
					{/each}
				</tbody>
			</table>
			<p class="dim small">The suggested party (fighter, rogue, wizard, cleric, level 3), played by the computer on both sides, from the saved draft.</p>
		{/if}
		{#if sim.error}<p class="err">{sim.error}</p>{/if}
	</div>
	<div>
		{#if map}
			<TileGrid bind:rows swatches={BATTLE_SWATCHES} {markers} onMarkerMove={move} onCellClick={click} size={34} />
			<p class="dim small">Paint the map itself under Battle maps.</p>
		{:else}
			<p class="dim">Pick a battle map to place the party and foes.</p>
		{/if}
	</div>
</div>

<style>
	.cols {
		display: grid;
		grid-template-columns: minmax(280px, 340px) 1fr;
		gap: var(--sp-4);
		align-items: start;
	}
	.form {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.f {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: var(--fs-sm);
		font-weight: 600;
	}
	.f input,
	.f select,
	.place select {
		min-height: 40px;
		padding: 0 var(--sp-2);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		background: #fff;
		font-weight: 400;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--sp-2);
	}
	.check {
		display: flex;
		gap: var(--sp-2);
		align-items: center;
		font-size: var(--fs-sm);
	}
	.place {
		display: flex;
		flex-wrap: wrap;
		gap: var(--sp-2);
	}
	.place button,
	.sim {
		min-height: 40px;
		padding: 0 var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		background: var(--panel-2);
		cursor: pointer;
		font-weight: 600;
	}
	.place button.on {
		border-color: var(--accent);
		box-shadow: 0 0 0 2px var(--accent) inset;
		background: #fff;
	}
	table {
		border-collapse: collapse;
		font-size: var(--fs-sm);
	}
	td,
	th {
		padding: 4px 8px;
		border-bottom: 1px solid var(--panel-2);
		text-align: left;
	}
	.small {
		font-size: var(--fs-xs);
	}
	.err {
		color: var(--bad);
	}
	h3 {
		margin-top: var(--sp-2);
	}
</style>
