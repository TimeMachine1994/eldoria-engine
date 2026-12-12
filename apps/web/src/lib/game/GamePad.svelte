<!--
	On-screen pad for touch screens (FE-ELDORIA D-256): a cross on the left thumb, A and B on the right, Menu at the
	top. Big targets (Fitts), always in the same place (Jakob). Presses go to whichever scene holds the pad.
-->
<script lang="ts">
	import { padPress } from '@eldoria/renderer/pad';
	import type { Facing } from '@eldoria/engine/rpg/types';

	let { onMenu }: { onMenu?: () => void } = $props();
	let held = $state<Facing | null>(null);

	function dir(d: Facing | null) {
		held = d;
		padPress.dir(d);
	}
	const DIRS: Array<[Facing, string, string]> = [
		['up', '▲', 'Up'],
		['left', '◀', 'Left'],
		['right', '▶', 'Right'],
		['down', '▼', 'Down']
	];
</script>

<div class="pad" aria-label="Game pad">
	<div class="cross">
		{#each DIRS as [d, glyph, label] (d)}
			<button
				class="d {d}"
				class:on={held === d}
				aria-label={label}
				onpointerdown={(e) => {
					(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
					dir(d);
				}}
				onpointerup={() => dir(null)}
				onpointercancel={() => dir(null)}>{glyph}</button
			>
		{/each}
	</div>
	<div class="ab">
		<button class="b" aria-label="B: back, hold to run" onpointerdown={() => padPress.b(true)} onpointerup={() => padPress.b(false)} onpointercancel={() => padPress.b(false)}>B</button>
		<button class="a" aria-label="A: talk, use, confirm" onclick={() => padPress.a()}>A</button>
	</div>
	{#if onMenu}<button class="menu" onclick={onMenu}>Menu</button>{/if}
</div>

<style>
	.pad {
		position: absolute;
		inset: auto 0 max(12px, env(safe-area-inset-bottom)) 0;
		height: 176px;
		pointer-events: none;
		z-index: 5;
	}
	.pad button {
		pointer-events: auto;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		border: 2px solid rgba(28, 35, 66, 0.55);
		background: rgba(255, 253, 246, 0.82);
		color: var(--text);
		font-weight: 700;
		backdrop-filter: blur(2px);
	}
	.cross {
		position: absolute;
		left: 14px;
		bottom: 0;
		width: 168px;
		height: 168px;
	}
	.d {
		position: absolute;
		width: 58px;
		height: 58px;
		border-radius: 12px;
	}
	.d.on {
		background: var(--highlight);
		border-color: var(--gold);
	}
	.up {
		left: 55px;
		top: 0;
	}
	.down {
		left: 55px;
		bottom: 0;
	}
	.left {
		left: 0;
		top: 55px;
	}
	.right {
		right: 0;
		top: 55px;
	}
	.ab {
		position: absolute;
		right: 14px;
		bottom: 10px;
		width: 160px;
		height: 130px;
	}
	.a,
	.b {
		position: absolute;
		border-radius: 50%;
		font-size: 1.3rem;
	}
	.a {
		width: 80px;
		height: 80px;
		right: 0;
		top: 0;
		background: rgba(47, 111, 214, 0.9);
		color: #fff;
		border-color: #1d4fa8;
	}
	.b {
		width: 66px;
		height: 66px;
		left: 0;
		bottom: 0;
	}
	.menu {
		position: absolute;
		left: 50%;
		bottom: 8px;
		transform: translateX(-50%);
		min-height: 40px;
		padding: 0 18px;
		border-radius: 999px;
	}
</style>
