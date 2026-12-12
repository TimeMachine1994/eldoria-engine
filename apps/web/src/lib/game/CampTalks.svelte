<!-- Camp: each pair's bond toward rank A, and their talks when ready (ready pairs first, so the new thing is on top). -->
<script lang="ts">
	import { campPairs, seeTalk, talkLines, type CampPair, type SupportRank, type TalkSet } from '@eldoria/engine/rpg/camp';
	import type { GameController } from './controller.svelte';

	let { game: ctl }: { game: GameController } = $props();
	let watching = $state<{ pair: CampPair; rank: SupportRank; i: number } | null>(null);
	const sets = $derived(ctl.campaign.campTalks as TalkSet[]);
	const pairs = $derived.by(() => {
		void ctl.tick;
		return campPairs(ctl.session.state, sets);
	});
	const lines = $derived(watching ? talkLines(watching.pair, watching.rank) : []);
	function next() {
		if (!watching) return;
		if (watching.i < lines.length - 1) watching.i += 1;
		else {
			const w = watching;
			ctl.session.update((s) => seeTalk(s, w.pair.key, w.rank));
			ctl.autosave();
			watching = null;
		}
	}
</script>

{#if watching}
	<div class="talk" role="dialog" aria-label="Camp talk">
		<p class="who">{lines[watching.i]?.name}</p>
		<p class="line">{lines[watching.i]?.text}</p>
		<button class="go" onclick={next}>{watching.i < lines.length - 1 ? 'Next' : 'End talk'}</button>
	</div>
{:else}
	<ul class="pairs">
		{#each pairs as p (p.key)}
			<li class:ready={!!p.ready}>
				<div class="names"><b>{p.aName} &amp; {p.bName}</b> <span class="dim small">{p.rank ? `Rank ${p.rank}` : 'No rank yet'}</span></div>
				<div class="bar"><span style:width="{Math.round(p.progress * 100)}%"></span></div>
				{#if p.ready}<button class="go" onclick={() => (watching = { pair: p, rank: p.ready!, i: 0 })}>Talk (rank {p.ready})</button>
				{:else if p.next}<span class="dim small">Win battles side by side to reach rank {p.next.rank}.</span>{/if}
			</li>
		{:else}
			<li class="dim">A party of one has no one to talk to.</li>
		{/each}
	</ul>
	<p class="dim small">Heroes with a rank fight better next to each other: +1 or +2 to hit.</p>
{/if}

<style>
	.pairs {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.pairs li {
		padding: var(--sp-2) var(--sp-3);
		border: 1px solid var(--panel-2);
		border-radius: var(--radius);
		background: #fff;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.pairs li.ready {
		border-color: var(--gold);
		box-shadow: 0 0 0 2px var(--gold-bright);
	}
	.bar {
		height: 8px;
		background: var(--panel-2);
		border-radius: 999px;
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: #e36a8f;
	}
	.small {
		font-size: var(--fs-xs);
	}
	.go {
		align-self: flex-start;
		min-height: 40px;
		padding: 0 var(--sp-3);
		border: var(--border) solid var(--accent-strong);
		border-radius: var(--radius-sm);
		background: var(--accent);
		color: #fff;
		font-weight: 700;
		cursor: pointer;
	}
	.talk {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		padding: var(--sp-3);
		border: 2px solid var(--edge);
		border-radius: var(--radius);
		background: #fff;
	}
	.who {
		font-weight: 700;
		color: var(--title-2);
	}
	.line {
		font-size: var(--fs-lg);
	}
</style>
