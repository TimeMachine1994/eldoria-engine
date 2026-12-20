<!--
	A battle: the Phaser board and the Svelte HUD side by side (desktop, landscape phone) or stacked (portrait phone,
	HUD under the board in the thumb zone). The board restarts with the new size when the window changes shape.
-->
<script lang="ts">
	import { onMount } from 'svelte';
	import type Phaser from 'phaser';
	import type { Battle, Outcome } from '@eldoria/engine/rules/battle';
	import type { FightId } from '@eldoria/engine/scenario';
	import type { BattleSpeed } from '@eldoria/engine/rpg/types';
	import { canvasLayout } from '@eldoria/engine/view/layout';
	import type { MapView } from '@eldoria/engine/view/view';
	import type { HudCommand, HudState } from '@eldoria/renderer/hud';
	import BattleHud from './BattleHud.svelte';

	interface Props {
		battle: Battle;
		fight?: FightId;
		looks?: Record<string, { color: string; shape: string; sprite?: string }>;
		sideName?: string;
		speed?: () => BattleSpeed;
		/** Isometric or square board (Settings > Map view); a change redraws the open battle. Default: ?view=, else isometric. */
		mapView?: MapView;
		onEnd?: (outcome: Outcome, battle: Battle) => void;
		onEvent?: (name: string) => void;
		can?: (feature: string) => boolean;
		blocked?: () => boolean;
		coach?: { id: string; coach: string } | null;
		onCoachDone?: () => void;
	}
	let { battle, fight, looks, sideName, speed, mapView, onEnd, onEvent, can, blocked, coach = null, onCoachDone }: Props = $props();

	let host: HTMLDivElement;
	let board: HTMLDivElement;
	let hud = $state<HudState | null>(null);
	let banner = $state<{ text: string; sub: string; tone: string; key: number } | null>(null);
	let hover = $state('');
	let narrow = $state(false);
	let scene: import('@eldoria/renderer/BattleScene').BattleScene | null = null;

	const send = (c: HudCommand) => scene?.command(c);
	const selectAct = (i: number) => scene?.selectAct(i);

	// Settings > Map view changed mid-fight: restart the board in the new view with the same Battle.
	$effect(() => {
		const v = mapView;
		if (!v || !scene || !board) return;
		const r = board.getBoundingClientRect();
		const data = scene.restartData(canvasLayout(Math.round(r.width), Math.round(r.height), matchMedia('(pointer: coarse)').matches));
		if (data.mapView !== v) scene.scene.restart({ ...data, mapView: v });
	});

	onMount(() => {
		let game: Phaser.Game | null = null;
		let disposed = false;
		let timer = 0;
		const ro = new ResizeObserver(() => {
			clearTimeout(timer);
			timer = window.setTimeout(resize, 150);
		});
		const size = () => {
			const r = board.getBoundingClientRect();
			return { w: Math.max(240, Math.round(r.width)), h: Math.max(200, Math.round(r.height)) };
		};
		const touch = () => matchMedia('(pointer: coarse)').matches;
		let last = { w: 0, h: 0 };
		function resize() {
			narrow = host.clientWidth < 760 && host.clientHeight > host.clientWidth;
			if (!game || !scene) return;
			const s = size();
			if (s.w === last.w && s.h === last.h) return;
			last = s;
			game.scale.setGameSize(s.w, s.h);
			scene.scene.restart(scene.restartData(canvasLayout(s.w, s.h, touch())));
		}
		(async () => {
			const [{ createGame }, { BattleScene }] = await Promise.all([import('./phaser'), import('@eldoria/renderer/BattleScene')]);
			if (disposed) return;
			narrow = host.clientWidth < 760 && host.clientHeight > host.clientWidth;
			await Promise.resolve();
			last = size();
			game = createGame(board, last.w, last.h);
			let n = 0;
			const sc = new BattleScene();
			scene = sc;
			game.scene.add('battle', sc, true, {
				battle,
				fight,
				looks,
				sideName,
				mapView,
				layout: canvasLayout(last.w, last.h, touch()),
				hooks: {
					hud: (s: HudState) => (hud = s),
					hover: (t: string) => (hover = t),
					banner: (b: { text: string; sub: string; tone: string; ms: number }) => {
						const key = ++n;
						banner = { ...b, key };
						setTimeout(() => banner?.key === key && (banner = null), b.ms + 50);
					},
					end: onEnd,
					event: onEvent,
					speed,
					blocked
				}
			});
			ro.observe(host);
			ro.observe(board);
		})();
		return () => {
			disposed = true;
			ro.disconnect();
			clearTimeout(timer);
			game?.destroy(true);
			scene = null;
		};
	});
</script>

<div class="battle" class:narrow bind:this={host}>
	<div class="board" bind:this={board}>
		{#if banner}
			<div class="b-banner {banner.tone}" style:--dur="{banner.key ? banner.text.length * 0 + 1 : 1}s" aria-hidden="true">
				<div class="b-text">{banner.text}</div>
				{#if banner.sub}<div class="b-sub">{banner.sub}</div>{/if}
			</div>
		{/if}
		{#if hover}<p class="hover">{hover}</p>{/if}
	</div>
	<div class="side">
		{#if hud}
			<BattleHud {hud} {send} {selectAct} {can} {coach} {onCoachDone} compact={narrow} />
		{:else}
			<div class="loading" role="status">Setting up the battle…</div>
		{/if}
	</div>
</div>

<style>
	.battle {
		position: relative;
		width: 100%;
		height: 100%;
		display: grid;
		grid-template-columns: 1fr minmax(300px, 380px);
		background: #dfe6f2;
		overflow: hidden;
	}
	.battle.narrow {
		grid-template-columns: 1fr;
		grid-template-rows: 1fr auto;
	}
	.board {
		position: relative;
		min-width: 0;
		min-height: 0;
		touch-action: none;
	}
	.board :global(canvas) {
		display: block;
	}
	.side {
		min-height: 0;
		overflow: hidden;
	}
	.narrow .side {
		height: min(46dvh, 400px);
	}
	.loading {
		padding: var(--sp-4);
		color: var(--text-dim);
	}
	.hover {
		position: absolute;
		left: var(--sp-2);
		bottom: var(--sp-2);
		margin: 0;
		padding: 2px 8px;
		border-radius: var(--radius-sm);
		background: rgba(255, 253, 246, 0.9);
		font-size: var(--fs-xs);
		pointer-events: none;
	}
	.b-banner {
		--band: #1d2a5c;
		--edge: #9fc0ff;
		position: absolute;
		left: 0;
		right: 0;
		top: 38%;
		z-index: 4;
		pointer-events: none;
		text-align: center;
		padding: var(--sp-3) 0;
		background: linear-gradient(90deg, transparent, var(--band) 15%, var(--band) 85%, transparent);
		border-block: 2px solid var(--edge);
		color: #fff;
		animation: band 1.2s var(--ease-out) both;
	}
	.b-banner.win {
		--band: #7a4a00;
		--edge: #ffe28a;
	}
	.b-banner.lose {
		--band: #4a1020;
		--edge: #ff8f8f;
	}
	.b-text {
		font-family: var(--font-display);
		font-size: var(--fs-xl);
		font-weight: 700;
		letter-spacing: 0.1em;
	}
	.b-sub {
		font-size: var(--fs-sm);
		opacity: 0.9;
	}
	@keyframes band {
		0% {
			transform: scaleX(0.2);
			opacity: 0;
		}
		20% {
			transform: none;
			opacity: 1;
		}
		80% {
			opacity: 1;
		}
		100% {
			opacity: 0;
		}
	}
</style>
