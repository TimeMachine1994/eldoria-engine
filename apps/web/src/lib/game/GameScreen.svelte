<!-- One running game: the field or a battle, with windows and talk over it. -->
<script lang="ts">
	import { onDestroy, onMount, untrack } from 'svelte';
	import type { GameController } from './controller.svelte';
	import FieldView from './FieldView.svelte';
	import BattleView from './BattleView.svelte';
	import Dialogue from './Dialogue.svelte';
	import CutscenePanel from './CutscenePanel.svelte';
	import GameMenu from './GameMenu.svelte';
	import ShopWindow from './ShopWindow.svelte';
	import RestWindow from './RestWindow.svelte';
	import TalkBox from './TalkBox.svelte';
	import Modal from './Modal.svelte';
	import EndScreen from './EndScreen.svelte';
	import RespecWindow from './RespecWindow.svelte';
	import { applySettings } from './settings';
	import { configureCampaignAssets } from './assets';
	import { markAssetsConfigured } from './phaser';
	import { currentMapView } from '@eldoria/engine/view/view';

	let { game: ctl }: { game: GameController } = $props();
	configureCampaignAssets(untrack(() => ctl.campaign));
	markAssetsConfigured();
	const top = $derived(ctl.overlays.at(-1) ?? null);
	const mapView = $derived((void ctl.tick, currentMapView(ctl.session.state.settings.mapView)));

	onMount(() => {
		applySettings(ctl.session.state.settings);
		ctl.start();
		// For browser tests and debugging in the console (the player's own game only).
		(window as unknown as { __eldoria: GameController }).__eldoria = ctl;
		const leave = () => void ctl.flush();
		window.addEventListener('pagehide', leave);
		return () => window.removeEventListener('pagehide', leave);
	});
	onDestroy(() => ctl.dispose());
</script>

<div class="game" id="ui" data-mode={ctl.mode}>
	{#if ctl.mode === 'battle' && ctl.battle}
		{#key ctl.battle.battle}
			<BattleView
				battle={ctl.battle.battle}
				looks={ctl.battle.looks}
				sideName={ctl.battle.sideName}
				speed={() => ctl.session.state.settings.battleSpeed}
				{mapView}
				onEnd={(o, b) => ctl.endBattle(o, b)}
				onEvent={(e) => ctl.tut(e)}
				can={ctl.can}
				coach={ctl.coach}
				onCoachDone={() => (ctl.coach = null)}
				blocked={() => ctl.overlays.length > 0}
			/>
		{/key}
	{:else}
		<FieldView game={ctl} />
	{/if}

	{#if ctl.hint && !top}
		<div class="hint" role="status">
			<p>{ctl.hint.text}</p>
			<button onclick={() => (ctl.hint = null)} aria-label="Dismiss hint">✕</button>
		</div>
	{/if}

	{#if top?.kind === 'talk'}
		{#key top}<Dialogue game={ctl} npc={top.npc} />{/key}
	{:else if top?.kind === 'cutscene'}
		{#key top}<CutscenePanel game={ctl} scene={top.scene} />{/key}
	{:else if top?.kind === 'note'}
		{#key top}
			<TalkBox speaker={top.title} node={{ id: 'note', speaker: top.title, lines: [top.text], options: [{ index: 0, text: 'Close' }] }} onPick={() => ctl.close()} onClose={() => ctl.close()} />
		{/key}
	{:else if top?.kind === 'menu'}
		<GameMenu game={ctl} />
	{:else if top?.kind === 'shop'}
		<ShopWindow game={ctl} shopId={top.shopId} />
	{:else if top?.kind === 'rest'}
		<RestWindow game={ctl} rest={top.rest} />
	{:else if top?.kind === 'respec'}
		<RespecWindow game={ctl} />
	{:else if top?.kind === 'end'}
		<EndScreen game={ctl} />
	{:else if top?.kind === 'result'}
		<Modal title={top.won ? 'Victory' : 'Defeat'}>
			<p class={top.won ? 'good' : 'bad'}><b>{top.headline}</b></p>
			{#each top.lines as l (l)}<p>{l}</p>{/each}
			{#snippet actions()}
				<button class="primary" data-autofocus onclick={() => ctl.close()}>Continue</button>
			{/snippet}
		</Modal>
	{/if}
</div>

<style>
	.game {
		position: fixed;
		inset: 0;
		overflow: hidden;
		background: #dfe6f2;
	}
	.hint {
		position: absolute;
		left: 50%;
		top: max(76px, calc(env(safe-area-inset-top) + 68px));
		transform: translateX(-50%);
		z-index: 10;
		width: min(560px, calc(100% - 24px));
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		padding: var(--sp-2) var(--sp-3);
		background: var(--panel);
		border: var(--border) solid var(--gold);
		border-radius: var(--radius);
		box-shadow: var(--elev-2);
		animation: drop var(--dur) var(--ease-out);
	}
	.hint p {
		flex: 1;
	}
	.hint button {
		min-width: 40px;
		min-height: 40px;
		border: 0;
		background: none;
		cursor: pointer;
	}
	@keyframes drop {
		from {
			transform: translate(-50%, -8px);
			opacity: 0;
		}
	}
	.good {
		color: var(--good);
	}
	.bad {
		color: var(--bad);
	}
	.primary {
		min-height: var(--target);
		padding: 0 var(--sp-5);
		border: var(--border) solid var(--accent-strong);
		border-radius: var(--radius);
		background: var(--accent);
		color: #fff;
		font-weight: 700;
		cursor: pointer;
	}
</style>
