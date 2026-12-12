<!--
	One unit at a glance (Miller, chunking): portrait, name, an HP bar with numbers, AC and speed, and at most
	three condition chips. Heroes have a green frame, foes red (similarity), and the card is one bounded region.
-->
<script lang="ts">
	import type { HudUnit } from '@eldoria/renderer/hud';
	import { portraitUrl } from './phaser';

	let { unit, compact = false }: { unit: HudUnit; compact?: boolean } = $props();
	const frac = $derived(unit.maxHp ? unit.hp / unit.maxHp : 0);
	const tone = $derived(frac > 0.5 ? 'ok' : frac > 0.25 ? 'low' : 'crit');
	const img = $derived(portraitUrl(unit.figure));
	const chips = $derived(unit.statuses.slice(0, 3));
	const more = $derived(unit.statuses.length - chips.length);
	const initials = $derived(
		unit.name
			.split(/\s+/)
			.slice(0, 2)
			.map((w) => w[0]?.toUpperCase() ?? '')
			.join('')
	);
</script>

<div class="card" class:foe={unit.side === 'monsters'} class:compact>
	<div class="portrait" aria-hidden="true">
		{#if img}
			<img src={img} alt="" width="64" height="64" />
		{:else}
			<span class="disc" style:background={unit.look?.color ?? (unit.side === 'monsters' ? '#c0362a' : '#2f6fd6')}>{initials}</span>
		{/if}
	</div>
	<div class="info">
		<p class="name">{unit.name}</p>
		{#if !compact}<p class="label">{unit.label}</p>{/if}
		<div class="hp" role="meter" aria-label="Hit points" aria-valuemin="0" aria-valuemax={unit.maxHp} aria-valuenow={unit.hp}>
			<div class="bar"><span class={tone} style:width="{Math.round(frac * 100)}%"></span></div>
			<span class="nums">{unit.hp}/{unit.maxHp}</span>
		</div>
		<p class="stats"><span title="Armor Class">AC {unit.ac}</span><span title="Speed">{unit.speedFt} ft.</span></p>
		{#if chips.length}
			<ul class="chips" aria-label="Conditions">
				{#each chips as c (c)}<li>{c}</li>{/each}
				{#if more > 0}<li title={unit.statuses.slice(3).join(', ')}>+{more}</li>{/if}
			</ul>
		{/if}
	</div>
</div>

<style>
	.card {
		display: flex;
		gap: var(--sp-3);
		align-items: flex-start;
	}
	.portrait {
		flex: none;
		width: 64px;
		height: 64px;
		border: 3px solid var(--good);
		border-radius: var(--radius-sm);
		background: var(--panel-2);
		overflow: hidden;
		display: grid;
		place-items: center;
	}
	.foe .portrait {
		border-color: var(--bad);
	}
	.compact .portrait {
		width: 48px;
		height: 48px;
	}
	img {
		width: 100%;
		height: 100%;
		image-rendering: pixelated;
	}
	.disc {
		width: 80%;
		height: 80%;
		border-radius: 50%;
		display: grid;
		place-items: center;
		color: #fff;
		font-weight: 700;
		text-shadow: 0 1px 2px #000;
	}
	.info {
		min-width: 0;
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.name {
		font-weight: 700;
		color: var(--good);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.foe .name {
		color: var(--bad);
	}
	.label {
		font-size: var(--fs-xs);
		color: var(--text-dim);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.hp {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
	}
	.bar {
		flex: 1;
		height: 10px;
		background: #1c2342;
		border-radius: var(--radius-pill);
		padding: 2px;
	}
	.bar span {
		display: block;
		height: 100%;
		border-radius: var(--radius-pill);
		transition: width var(--dur) var(--ease-out);
	}
	.ok {
		background: #63d471;
	}
	.low {
		background: var(--gold-bright);
	}
	.crit {
		background: #e5533d;
	}
	.nums {
		font-size: var(--fs-sm);
		font-variant-numeric: tabular-nums;
		font-weight: 600;
	}
	.stats {
		display: flex;
		gap: var(--sp-3);
		font-size: var(--fs-sm);
		color: var(--text-dim);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--sp-1);
		margin: 2px 0 0;
		padding: 0;
		list-style: none;
	}
	.chips li {
		font-size: var(--fs-xs);
		padding: 1px 8px;
		border-radius: var(--radius-pill);
		background: color-mix(in srgb, var(--warn) 14%, var(--panel));
		border: 1px solid var(--warn);
		color: var(--warn);
		font-weight: 600;
	}
</style>
