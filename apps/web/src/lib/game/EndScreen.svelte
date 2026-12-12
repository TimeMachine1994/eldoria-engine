<!--
	The end of a chapter (peak-end rule: the last screen is what players remember). What happened, in story order,
	the party with their levels, and two clear ways on: keep exploring, or go home.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { endSummary } from '@eldoria/engine/rpg/ending';
	import type { GameController } from './controller.svelte';

	let { game: ctl }: { game: GameController } = $props();
	const sum = $derived(endSummary(ctl.session.state));
</script>

<div class="scrim">
	<div class="end" role="dialog" aria-modal="true" aria-label={sum.title}>
		<p class="eyebrow">Chapter complete</p>
		<h2>{sum.title}</h2>
		<ul class="story">{#each sum.lines as l (l)}<li>{l}</li>{/each}</ul>
		<ul class="heroes">
			{#each sum.heroes as h (h.name)}
				<li><b>{h.name}</b> <span>level {h.level}</span>{#if h.levelUp}<span class="up">Level up ready</span>{/if}</li>
			{/each}
		</ul>
		<p class="gold">{sum.gold} gp in the purse</p>
		<div class="row">
			<button onclick={() => ctl.close()}>Keep exploring</button>
			<button class="primary" onclick={async () => (await ctl.flush(), goto('/home'))}>Back to Home</button>
		</div>
	</div>
</div>

<style>
	.scrim {
		position: absolute;
		inset: 0;
		z-index: 40;
		display: grid;
		place-items: center;
		padding: var(--sp-3);
		background: radial-gradient(circle at 50% 30%, rgba(244, 211, 94, 0.25), rgba(15, 18, 54, 0.85));
		animation: fade var(--dur-slow) ease-out;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	.end {
		width: min(560px, 100%);
		max-height: 100%;
		overflow-y: auto;
		padding: var(--sp-5);
		background: var(--panel);
		border: 3px solid var(--gold);
		border-radius: var(--radius-lg);
		box-shadow: 0 0 60px rgba(244, 211, 94, 0.4);
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
		animation: rise var(--dur-slow) var(--ease-spring);
	}
	@keyframes rise {
		from {
			transform: translateY(24px) scale(0.96);
			opacity: 0;
		}
	}
	.eyebrow {
		color: var(--gold);
		font-weight: 700;
		letter-spacing: 0.15em;
		text-transform: uppercase;
		font-size: var(--fs-xs);
	}
	h2 {
		font-family: var(--font-display);
		font-size: var(--fs-xl);
	}
	.story {
		margin: 0;
		padding-left: 1.2em;
	}
	.heroes {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.heroes li {
		display: flex;
		gap: var(--sp-2);
		align-items: baseline;
		padding: 4px 0;
		border-bottom: 1px solid var(--panel-2);
	}
	.up {
		color: var(--gold);
		font-weight: 700;
		font-size: var(--fs-xs);
	}
	.gold {
		color: var(--gold);
		font-weight: 700;
	}
	.row {
		display: flex;
		justify-content: flex-end;
		gap: var(--sp-2);
	}
	button {
		min-height: var(--target);
		padding: 0 var(--sp-4);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: var(--panel-2);
		font-weight: 700;
		cursor: pointer;
	}
	.primary {
		background: var(--accent);
		border-color: var(--accent-strong);
		color: #fff;
	}
</style>
