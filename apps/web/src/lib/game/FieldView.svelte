<!--
	The walkable field (Phaser WorldScene) with its HTML HUD: the current goal (goal-gradient: always know the next
	step), the save state, the menu button, and the pad on touch screens.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import type Phaser from 'phaser';
	import type { GameController } from './controller.svelte';
	import { mainQuests, questLine } from '@eldoria/engine/rpg/journal';
	import GamePad from './GamePad.svelte';

	let { game: ctl }: { game: GameController } = $props();
	let host: HTMLDivElement;
	let touch = $state(false);

	const goal = $derived.by(() => {
		void ctl.tick;
		const q = mainQuests(ctl.story, ctl.session.state)[0];
		return q ? questLine(q, ctl.session.state) : null;
	});
	const place = $derived.by(() => {
		void ctl.tick;
		return ctl.placeName(ctl.session.state.world.map);
	});

	onMount(() => {
		let game: Phaser.Game | null = null;
		let disposed = false;
		touch = matchMedia('(pointer: coarse)').matches;
		(async () => {
			const [{ createGame }, { WorldScene }, { onPadLayout }] = await Promise.all([
				import('./phaser'),
				import('@eldoria/renderer/WorldScene'),
				import('@eldoria/renderer/pad')
			]);
			if (disposed) return;
			onPadLayout(() => ({ deck: 0, wing: 0 }));
			game = createGame(host, host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
			const scene = new WorldScene();
			game.scene.add('world', scene, true, { session: ctl.session, hooks: ctl.fieldHooks(), world: ctl.world });
			ctl.field = scene;
			// A window already open (#ui > .scrim / .dlg) makes the scene start paused (renderer FieldGate).
		})();
		return () => {
			disposed = true;
			ctl.field = null;
			game?.destroy(true);
		};
	});
</script>

<div class="field">
	<div class="canvas" bind:this={host}></div>
	<header class="hud-top">
		<div class="where">
			<p class="place">{place}</p>
			{#if goal?.goal}
				<p class="goal" title={goal.title}><span class="dot" aria-hidden="true"></span>{goal.goal}</p>
			{/if}
		</div>
		<div class="row">
			<span class="save {ctl.saveStatus.state}" role="status" aria-live="polite">
				{ctl.saveStatus.state === 'saving' ? 'Saving…' : ctl.saveStatus.state === 'saved' ? 'Saved' : ctl.saveStatus.state === 'error' ? 'Not saved' : ''}
			</span>
			<button class="menu-btn" onclick={() => ctl.fieldHooks().menu()} aria-keyshortcuts="Escape M">Menu</button>
		</div>
	</header>
	{#if touch}<GamePad />{/if}
</div>

<style>
	.field {
		position: absolute;
		inset: 0;
		background: #dfe6f2;
	}
	.canvas {
		position: absolute;
		inset: 0;
	}
	.canvas :global(canvas) {
		display: block;
	}
	.hud-top {
		position: absolute;
		top: max(8px, env(safe-area-inset-top));
		left: 8px;
		right: 8px;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: var(--sp-2);
		pointer-events: none;
		z-index: 4;
	}
	.hud-top > * {
		pointer-events: auto;
	}
	.where {
		max-width: min(60vw, 420px);
		padding: var(--sp-2) var(--sp-3);
		background: rgba(255, 253, 246, 0.92);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		box-shadow: var(--elev-1);
	}
	.place {
		font-weight: 700;
		font-size: var(--fs-sm);
		color: var(--title-2);
	}
	.goal {
		font-size: var(--fs-sm);
		display: flex;
		gap: 6px;
		align-items: baseline;
	}
	.dot {
		flex: none;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--gold);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--gold) 25%, transparent);
	}
	.menu-btn {
		min-height: var(--target);
		padding: 0 var(--sp-4);
		border: var(--border) solid var(--accent-strong);
		border-radius: var(--radius);
		background: var(--accent);
		color: #fff;
		font-weight: 700;
		cursor: pointer;
	}
	.save {
		font-size: var(--fs-xs);
		padding: 2px 8px;
		border-radius: var(--radius-pill);
		background: rgba(255, 253, 246, 0.9);
	}
	.save:empty {
		display: none;
	}
	.save.error {
		color: var(--bad);
		font-weight: 700;
	}
</style>
