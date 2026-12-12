<script lang="ts">
	import { onMount } from 'svelte';
	import GameScreen from '#lib/game/GameScreen.svelte';
	import { GameController } from '#lib/game/controller.svelte.ts';
	import { loadCampaign } from '#lib/game/campaigns.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let ctl = $state<GameController | null>(null);
	let error = $state('');

	onMount(async () => {
		try {
			const campaign = await loadCampaign(data.run.versionId);
			const sandbox = campaign.scripts.length ? await (await import('@eldoria/sandbox')).loadSandbox() : undefined;
			ctl = new GameController(data.run.id, campaign, structuredClone(data.state), sandbox);
		} catch (e) {
			error = (e as Error).message;
		}
	});
</script>

<svelte:head><title>{data.run.name} · Eldoria</title></svelte:head>

{#if ctl}
	<GameScreen game={ctl} />
{:else}
	<div class="loading" role="status">
		{#if error}<p>{error}</p><a href="/home">Back home</a>{:else}<p>Loading {data.run.name}…</p>{/if}
	</div>
{/if}

<style>
	.loading {
		position: fixed;
		inset: 0;
		display: grid;
		place-content: center;
		gap: var(--sp-2);
		background: var(--night-2);
		color: #e9dcc0;
		text-align: center;
	}
</style>
