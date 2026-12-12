<!--
	New run. Two cards, not a 20-field form (Hick, Parkinson): your own party of four suggested heroes, or the
	premade Haterades. The tutorial switch defaults on for a first run. One primary button.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { Button, Panel, NightScene } from '#lib/ui/index.ts';
	import PartyMaker, { type Pick } from '#lib/game/PartyMaker.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let heroes = $state<Pick[]>([
		{ sprite: 'human-1', name: '', cls: 'fighter' },
		{ sprite: 'halfling-1', name: '', cls: 'rogue' },
		{ sprite: 'elf-2', name: '', cls: 'wizard' },
		{ sprite: 'dwarf-2', name: '', cls: 'cleric' }
	]);
	let start = $state<'suggested' | 'haterades' | 'custom'>(untrack(() => (data.modes.includes('custom') ? 'suggested' : 'haterades')));
	let busy = $state(false);
</script>

<svelte:head><title>New run · {data.title}</title></svelte:head>

<NightScene />
<main class="wrap">
	<Panel title="New run: {data.title}" width="md">
		<form
			method="POST"
			class="stack"
			use:enhance={() => {
				busy = true;
				return async ({ update }) => {
					await update();
					busy = false;
				};
			}}
		>
			<input type="hidden" name="versionId" value={data.versionId} />
			<p class="dim">{data.blurb}</p>
			<fieldset class="cards">
				<legend>Your party</legend>
				{#if data.modes.includes('custom')}
				<label class="card" class:sel={start === 'suggested'}>
					<input type="radio" name="start" value="suggested" bind:group={start} />
					<strong>Your own heroes</strong>
					<span>A fighter, a rogue, a wizard and a cleric, ready at level 3. The Haterades are your rivals.</span>
				</label>
				<label class="card" class:sel={start === 'custom'}>
					<input type="radio" name="start" value="custom" bind:group={start} />
					<strong>Make your own</strong>
					<span>Pick each hero's look, name and class. About a minute.</span>
				</label>
				{/if}
				{#if data.modes.includes('haterades')}
				<label class="card" class:sel={start === 'haterades'}>
					<input type="radio" name="start" value="haterades" bind:group={start} />
					<strong>The Haterades</strong>
					<span>Four of the seven premade heroes, picked at random. The simplest way in.</span>
				</label>
				{/if}
			</fieldset>
			{#if start === 'custom'}
				<PartyMaker bind:heroes />
				<input type="hidden" name="heroes" value={JSON.stringify(heroes)} />
			{/if}
			<label class="field">
				<span>Run name <span class="dim">(optional)</span></span>
				<input name="name" maxlength="60" placeholder={data.title} />
			</label>
			<label class="switch">
				<input type="checkbox" name="tutorial" checked={data.tutorial} />
				<span>Teach me as I play <span class="dim">(controls appear when you need them)</span></span>
			</label>
			{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
			<Button type="submit" variant="primary" size="lg" block {busy}>Set out</Button>
			{#if data.versionId === 'builtin:tutorial'}
				<p class="skip">Know Fire Emblem or D&amp;D already? <a href="/runs/new">Skip the tutorial and start Eldoria</a></p>
			{/if}
		</form>
	</Panel>
</main>

<style>
	.wrap {
		position: relative;
		z-index: 1;
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: var(--sp-4);
	}
	.cards {
		border: 0;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: var(--sp-3);
	}
	legend {
		font-weight: 700;
		margin-bottom: var(--sp-2);
	}
	.card {
		display: flex;
		flex-direction: column;
		gap: var(--sp-1);
		padding: var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: var(--panel-2);
		cursor: pointer;
		min-height: 120px;
	}
	.card.sel {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 10%, #fff);
		box-shadow: 0 0 0 2px var(--accent) inset;
	}
	.card input {
		position: absolute;
		opacity: 0;
		pointer-events: none;
	}
	.card:has(input:focus-visible) {
		outline: 3px solid var(--accent);
	}
	.card span {
		font-size: var(--fs-sm);
		color: var(--text-dim);
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: var(--sp-1);
		font-weight: 600;
		font-size: var(--fs-sm);
	}
	.field input {
		min-height: var(--target);
		padding: var(--sp-2) var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		font-weight: 400;
	}
	.switch {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		min-height: var(--target);
	}
	.switch input {
		width: 22px;
		height: 22px;
	}
	.error {
		color: var(--bad);
	}
	.skip {
		text-align: center;
		font-size: var(--fs-sm);
		color: var(--text-dim);
	}
</style>
