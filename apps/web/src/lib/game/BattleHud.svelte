<!--
	The battle HUD, in HTML over the board. Laid out with the Laws of UX:
	- Jakob / mental model: unit card, forecast, then commands, as in Fire Emblem.
	- Hick / choice overload: at most three command buttons; rare tactics sit in one Tactics menu, and only the
	  ones that apply now are listed. Action choice is its own step with each option's reach and damage.
	- Von Restorff: one primary button. It is Confirm when a move or attack waits, else End turn. A command that
	  provokes turns it red and says so.
	- Fitts: commands sit at the bottom (the thumb zone on a phone), every target is at least 48 px.
	- Progressive disclosure: `can(feature)` hides controls the player has not been taught yet.
	- Cognitive load / Tesler: the forecast leads with odds and damage; the d20 maths is one tap away (Details).
-->
<script lang="ts">
	import type { HudCommand, HudState } from '@eldoria/renderer/hud';
	import UnitCard from './UnitCard.svelte';

	interface Props {
		hud: HudState;
		send: (c: HudCommand) => void;
		selectAct: (i: number) => void;
		can?: (feature: string) => boolean;
		compact?: boolean;
		/** A control that just unlocked: it pulses and its coach line shows once. */
		coach?: { id: string; coach: string } | null;
		onCoachDone?: () => void;
	}
	let { hud, send, selectAct, can = () => true, compact = false, coach = null, onCoachDone }: Props = $props();
	const TACTICS_COACH = ['battle.details', 'battle.withdraw', 'battle.avoidAoO', 'battle.auto', 'battle.fullAttack'];
	const pulse = (id: string | string[]) => !!coach && (Array.isArray(id) ? id.includes(coach.id) : coach.id === id);

	let actsOpen = $state(false);
	let tacticsOpen = $state(false);
	let logOpen = $state(false);

	const b = $derived(hud.buttons);
	const primary = $derived(hud.plan ? b.confirm : b.end);
	const primaryCmd = $derived<HudCommand>(hud.plan ? 'confirm' : 'end');
	const tactics = $derived(
		(
			[
				['withdraw', can('battle.withdraw')],
				['full', can('battle.fullAttack')],
				['rise', true],
				['avoid', can('battle.avoidAoO')],
				['auto', can('battle.auto')]
			] as const
		).filter(([name, ok]) => ok && (b[name].enabled || b[name].active))
	);
	const showView = $derived(b.view.enabled && (b.view.label === 'Go round' || b.view.label === 'Direct' || can('battle.details')));
	const headline = $derived(hud.panel.lines.slice(0, 1));
	const detail = $derived(hud.panel.lines.slice(1));

	function run(c: HudCommand) {
		actsOpen = false;
		tacticsOpen = false;
		send(c);
	}
	function onKey(e: KeyboardEvent) {
		if (e.key === 'Escape' && (actsOpen || tacticsOpen)) {
			actsOpen = tacticsOpen = false;
			e.stopPropagation();
		}
	}
</script>

<svelte:window onkeydown={onKey} />

<section class="hud" class:compact aria-label="Battle">
	<header class="top">
		<p class="banner" aria-live="polite">{hud.banner}</p>
		<div class="zoom" role="group" aria-label="Zoom">
			<button onclick={() => send('zoomOut')} aria-label="Zoom out">−</button>
			<button onclick={() => send('zoomFit')} aria-label="Fit the map">Fit</button>
			<button onclick={() => send('zoomIn')} aria-label="Zoom in">+</button>
		</div>
	</header>

	{#if coach && hud.playerTurn}
		<div class="coach" role="status">
			<span class="new">New</span>
			<p>{coach.coach}</p>
			<button onclick={() => onCoachDone?.()} aria-label="Got it">Got it</button>
		</div>
	{/if}

	<div class="card-row">
		<UnitCard unit={hud.shown} {compact} />
		{#if hud.budget}
			<ul class="pips" class:pulse={pulse('battle.step')} aria-label="Left this turn">
				<li class:on={hud.budget.move} title="Move action">Move</li>
				<li class:on={hud.budget.standard} title="Standard action">Act</li>
				{#if can('battle.step')}<li class:on={hud.budget.step} title="5-foot step">5 ft</li>{/if}
			</ul>
		{/if}
	</div>

	<div class="forecast" class:planned={!!hud.plan} aria-live="polite">
		{#if hud.panel.title}<h3>{hud.panel.title}</h3>{/if}
		{#each hud.panel.warn as w (w)}
			<p class="warn"><span aria-hidden="true">⚠</span> {w}</p>
		{/each}
		{#each headline as l (l)}<p class="headline">{l}</p>{/each}
		{#if detail.length && (hud.expanded || (!hud.plan && !compact && can('battle.details')))}
			<ul class="detail">
				{#each detail as l (l)}<li>{l}</li>{/each}
			</ul>
		{/if}
		{#if !hud.playerTurn && hud.busy && !hud.outcome}<p class="dim">Tap the map or press Enter to speed up.</p>{/if}
	</div>

	{#if hud.playerTurn}
		{#if hud.acts.length > 1 && can('battle.acts')}
			<div class="acts">
				<button class="act-current" class:pulse={pulse('battle.acts')} aria-haspopup="listbox" aria-expanded={actsOpen} onclick={() => ((actsOpen = !actsOpen), (tacticsOpen = false))}>
					<span class="icon" aria-hidden="true">{hud.acts[hud.actIndex].icon}</span>
					<span class="act-name">{hud.acts[hud.actIndex].name}</span>
					<span class="act-meta">{hud.acts[hud.actIndex].reach} · {hud.acts[hud.actIndex].effect}</span>
					<span aria-hidden="true">▾</span>
				</button>
				{#if actsOpen}
					<ul class="menu" role="listbox" aria-label="Choose an action">
						{#each hud.acts as a, i (i)}
							<li>
								<button role="option" aria-selected={i === hud.actIndex} class:sel={i === hud.actIndex} onclick={() => ((actsOpen = false), selectAct(i))}>
									<span class="icon" aria-hidden="true">{a.icon}</span>
									<span class="act-name">{a.name}</span>
									<span class="act-meta">{a.reach} · {a.effect}</span>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		{/if}

		<div class="commands">
			<button class="cmd" disabled={!b.undo.enabled} onclick={() => run('undo')}>Undo</button>
			{#if tactics.length || showView}
				<div class="tactics">
					<button class="cmd" class:pulse={pulse(TACTICS_COACH)} aria-haspopup="menu" aria-expanded={tacticsOpen} onclick={() => ((tacticsOpen = !tacticsOpen), (actsOpen = false))}>Tactics ▴</button>
					{#if tacticsOpen}
						<ul class="menu up" role="menu" aria-label="Tactics">
							{#if showView}
								<li><button role="menuitem" class:on={b.view.active} onclick={() => run('view')}>{b.view.label}</button></li>
							{/if}
							{#each tactics as [name] (name)}
								<li>
									<button role="menuitem" class:on={b[name].active} disabled={!b[name].enabled} onclick={() => run(name)}>{b[name].label}</button>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{/if}
			<button
				class="cmd primary"
				class:danger={hud.plan?.provokes}
				disabled={!primary.enabled}
				onclick={() => run(primaryCmd)}>{primary.label}</button
			>
		</div>
	{:else if b.end.active}
		<div class="commands"><button class="cmd primary" onclick={() => run('end')}>{b.end.label}</button></div>
	{/if}

	{#if hud.log.length}
		<div class="log">
			<button class="log-toggle" aria-expanded={logOpen} onclick={() => (logOpen = !logOpen)}>{logOpen ? 'Hide log' : 'Log'}</button>
			<ol aria-label="Battle log">
				{#each logOpen ? hud.log : hud.log.slice(compact ? -1 : -2) as l, i (i)}<li>{l}</li>{/each}
			</ol>
		</div>
	{/if}
</section>

<style>
	.hud {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		padding: var(--sp-3);
		background: var(--panel);
		color: var(--text);
		border-left: 3px solid #3c8c3c;
		overflow-y: auto;
		font-size: var(--fs-sm);
	}
	.hud > * {
		flex-shrink: 0;
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-2);
	}
	.banner {
		font-weight: 700;
		color: var(--gold);
		font-size: var(--fs-md);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.zoom {
		display: flex;
		gap: 4px;
	}
	.zoom button {
		min-width: 40px;
		min-height: 36px;
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		background: var(--panel-2);
		font-weight: 700;
		cursor: pointer;
	}
	.card-row {
		display: flex;
		align-items: flex-start;
		gap: var(--sp-2);
		padding: var(--sp-2);
		border: 1px solid var(--panel-2);
		border-radius: var(--radius);
		background: #fff;
	}
	.card-row :global(.card) {
		flex: 1;
		min-width: 0;
	}
	.pips {
		display: flex;
		flex-direction: column;
		gap: 4px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.pips li {
		font-size: var(--fs-xs);
		font-weight: 700;
		text-align: center;
		min-width: 52px;
		padding: 2px 6px;
		border-radius: var(--radius-pill);
		border: 1px solid var(--edge);
		color: var(--text-dim);
		text-decoration: line-through;
		opacity: 0.6;
	}
	.pips li.on {
		background: var(--accent);
		border-color: var(--accent-strong);
		color: #fff;
		text-decoration: none;
		opacity: 1;
	}
	.forecast {
		flex: 1 0 auto;
		min-height: 3em;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.forecast h3 {
		font-size: var(--fs-md);
	}
	.planned h3 {
		color: var(--accent-strong);
	}
	.warn {
		color: var(--warn);
		font-weight: 700;
		background: color-mix(in srgb, var(--warn) 10%, transparent);
		border-left: 3px solid var(--warn);
		padding: 2px 6px;
		border-radius: 4px;
	}
	.headline {
		font-weight: 600;
	}
	.detail {
		margin: 0;
		padding-left: 1.1em;
		color: var(--text-dim);
	}
	.acts,
	.tactics {
		position: relative;
	}
	.act-current,
	.menu button {
		width: 100%;
		min-height: var(--target);
		display: grid;
		grid-template-columns: auto 1fr auto;
		grid-template-areas: 'icon name chev' 'icon meta chev';
		align-items: center;
		column-gap: var(--sp-2);
		text-align: left;
		padding: 4px var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: var(--panel-2);
		cursor: pointer;
	}
	.icon {
		grid-area: icon;
		font-size: 1.3em;
	}
	.act-name {
		grid-area: name;
		font-weight: 700;
	}
	.act-meta {
		grid-area: meta;
		font-size: var(--fs-xs);
		color: var(--text-dim);
	}
	.act-current > :last-child {
		grid-area: chev;
	}
	.menu {
		position: absolute;
		left: 0;
		right: 0;
		top: calc(100% + 4px);
		z-index: 5;
		margin: 0;
		padding: var(--sp-1);
		list-style: none;
		background: var(--panel);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		box-shadow: var(--elev-2);
		display: flex;
		flex-direction: column;
		gap: 4px;
		animation: pop var(--dur-fast) var(--ease-out);
	}
	.menu.up {
		top: auto;
		bottom: calc(100% + 4px);
		min-width: 200px;
	}
	.menu.up button {
		display: block;
		font-weight: 600;
	}
	.menu button.sel,
	.menu button.on {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 12%, #fff);
	}
	.menu button:disabled {
		opacity: 0.45;
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: translateY(4px);
		}
	}
	.commands {
		display: grid;
		grid-template-columns: 1fr 1fr 1.4fr;
		gap: var(--sp-2);
	}
	.cmd {
		min-height: var(--target);
		width: 100%;
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: var(--panel-2);
		font-weight: 700;
		cursor: pointer;
		transition: transform var(--dur-instant);
	}
	.cmd:active:not(:disabled) {
		transform: scale(0.96);
	}
	.cmd:disabled {
		opacity: 0.45;
		cursor: default;
	}
	.cmd.primary {
		grid-column: 3;
		background: var(--accent);
		border-color: var(--accent-strong);
		color: #fff;
	}
	.commands > .cmd.primary:only-child {
		grid-column: 1 / -1;
	}
	.cmd.primary.danger {
		background: var(--bad);
		border-color: #8a2018;
	}
	.log {
		border-top: 1px solid var(--panel-2);
		padding-top: var(--sp-1);
		color: var(--text-dim);
		font-size: var(--fs-xs);
	}
	.log ol {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.log-toggle {
		float: right;
		background: none;
		border: 0;
		color: var(--accent);
		cursor: pointer;
		min-height: 32px;
	}
	.coach {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		padding: var(--sp-2) var(--sp-3);
		background: var(--highlight);
		border: var(--border) solid var(--gold);
		border-radius: var(--radius);
		animation: pop var(--dur) var(--ease-out);
	}
	.coach p {
		flex: 1;
	}
	.coach .new {
		font-size: var(--fs-xs);
		font-weight: 700;
		color: #fff;
		background: var(--gold);
		border-radius: 999px;
		padding: 1px 8px;
	}
	.coach button {
		min-height: 40px;
		border: var(--border) solid var(--gold);
		border-radius: var(--radius-sm);
		background: #fff;
		font-weight: 700;
		cursor: pointer;
	}
	.pulse {
		animation: pulse 1.1s ease-in-out infinite;
		box-shadow: 0 0 0 3px var(--gold-bright);
		border-radius: var(--radius);
	}
	@keyframes pulse {
		50% {
			box-shadow: 0 0 0 7px color-mix(in srgb, var(--gold-bright) 40%, transparent);
		}
	}
	.compact {
		padding: var(--sp-2);
		gap: var(--sp-1);
	}
</style>
