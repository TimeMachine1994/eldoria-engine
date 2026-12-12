<!-- Rest at a campfire (free, Heal check) or the inn (paid, always full): the cost and the odds up front. -->
<script lang="ts">
	import { campBlocked, campHealer, campRest, CAMP_HEAL_DC, innCost, innRest, partyHp, partyHurt, type RestResult } from '@eldoria/engine/rpg/rest';
	import type { GameController } from './controller.svelte';
	import Modal from './Modal.svelte';

	let { game: ctl, rest }: { game: GameController; rest: 'camp' | 'inn' } = $props();
	let result = $state<RestResult | null>(null);
	let error = $state('');

	const st = $derived.by(() => {
		void ctl.tick;
		return ctl.session.state;
	});
	const hurt = $derived(partyHurt(st.party));
	const blocked = $derived(rest === 'camp' ? campBlocked(st) : null);
	const healer = $derived(campHealer(st.party));
	const cost = $derived(innCost(st.party));

	function go() {
		try {
			let r: RestResult | null = null;
			ctl.session.update((s) => {
				r = rest === 'camp' ? campRest(s, () => ctl.session.d20()) : innRest(s);
			});
			result = r;
			if (r) for (const l of (r as RestResult).lines) ctl.session.logLine(l);
			ctl.autosave();
		} catch (e) {
			error = (e as Error).message;
		}
	}
</script>

<Modal title={rest === 'camp' ? 'Campfire' : 'The Lantern Inn'} onClose={() => ctl.close()}>
	<ul class="hp">
		{#each partyHp(st.party) as h (h.name)}
			<li><span>{h.name}</span><span class:low={h.hp < h.max}>{Math.max(0, h.hp)}/{h.max}</span></li>
		{/each}
	</ul>
	{#if result}
		{#each result.lines as l (l)}<p>{l}</p>{/each}
	{:else if !hurt}
		<p class="dim">Everyone is at full hit points.</p>
	{:else if blocked}
		<p>{blocked}</p>
	{:else if rest === 'camp'}
		<p>Free. {healer.name} makes a Heal check (DC {CAMP_HEAL_DC}, bonus {healer.mod >= 0 ? '+' : ''}{healer.mod}): a success heals everyone to full; a miss heals half of what each hero lost.</p>
	{:else}
		<p>{cost} gp for the party. Everyone wakes at full hit points.</p>
	{/if}
	{#if error}<p class="err" role="alert">{error}</p>{/if}
	{#snippet actions()}
		{#if !result && hurt && !blocked}
			<button class="btn" onclick={() => ctl.close()}>Not now</button>
			<button class="btn primary" disabled={rest === 'inn' && ctl.session.gold < cost} onclick={go}>{rest === 'camp' ? 'Make camp' : `Pay ${cost} gp`}</button>
		{:else}
			<button class="btn primary" onclick={() => ctl.close()}>Continue</button>
		{/if}
	{/snippet}
</Modal>

<style>
	.hp {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.hp li {
		display: flex;
		justify-content: space-between;
		padding: 4px 0;
		border-bottom: 1px solid var(--panel-2);
	}
	.low {
		color: var(--bad);
		font-weight: 700;
	}
	.err {
		color: var(--bad);
	}
	.btn {
		min-height: var(--target);
		padding: 0 var(--sp-4);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: var(--panel-2);
		font-weight: 700;
		cursor: pointer;
	}
	.btn.primary {
		background: var(--accent);
		border-color: var(--accent-strong);
		color: #fff;
	}
	.btn:disabled {
		opacity: 0.45;
	}
</style>
