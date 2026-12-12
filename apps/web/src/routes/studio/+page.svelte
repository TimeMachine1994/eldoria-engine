<!-- The studio home: your campaigns, and one form to start another (templates instead of an empty page: choice overload). -->
<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button, Panel, TextField } from '#lib/ui/index.ts';
	import { ago } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let from = $state('builtin:eldoria');
</script>

<svelte:head><title>Studio · Eldoria</title></svelte:head>

<div class="page">
	<header class="top"><a class="brand" href="/home">ELDORIA</a><span class="crumb">Studio</span></header>
	<main class="main">
		<Panel title="Start a campaign">
			<form method="POST" action="?/create" class="stack" use:enhance>
				<TextField label="Name" name="title" placeholder="The Sunken Keep" required />
				<fieldset class="from">
					<legend>Start from</legend>
					<label class:sel={from === 'builtin:eldoria'}><input type="radio" name="from" value="builtin:eldoria" bind:group={from} /><b>A copy of Eldoria</b><span>Every map, quest and battle, ready to change.</span></label>
					<label class:sel={from === 'builtin:tutorial'}><input type="radio" name="from" value="builtin:tutorial" bind:group={from} /><b>The drill yard</b><span>One small map and four battles. A good first project.</span></label>
					<label class:sel={from === 'blank'}><input type="radio" name="from" value="blank" bind:group={from} /><b>Blank</b><span>One empty field map.</span></label>
				</fieldset>
				{#if form?.error}<p class="err" role="alert">{form.error}</p>{/if}
				<Button type="submit" variant="primary">Create</Button>
			</form>
		</Panel>
		<Panel title="Your campaigns">
			{#if data.campaigns.length}
				<ul class="list">
					{#each data.campaigns as c (c.id)}
						<li>
							<a href="/studio/{c.id}"><b>{c.title}</b></a>
							<span class="tag {c.visibility}">{c.visibility}</span>
							<span class="dim">edited {ago(new Date(c.updatedAt))}</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="dim">No campaigns yet. Start one on the left.</p>
			{/if}
		</Panel>
	</main>
</div>

<style>
	.page {
		min-height: 100dvh;
		background: var(--bg);
	}
	.top {
		display: flex;
		gap: var(--sp-3);
		align-items: center;
		padding: var(--sp-3) var(--sp-4);
		background: var(--night-2);
		color: #e9dcc0;
	}
	.brand {
		font-family: var(--font-display);
		letter-spacing: 0.12em;
		color: var(--gold-bright);
		text-decoration: none;
	}
	.main {
		max-width: 1080px;
		margin: 0 auto;
		padding: var(--sp-4);
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
		gap: var(--sp-4);
		align-items: start;
	}
	.from {
		border: 0;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	legend {
		font-weight: 700;
		font-size: var(--fs-sm);
		margin-bottom: var(--sp-1);
	}
	.from label {
		display: grid;
		grid-template-columns: auto 1fr;
		column-gap: var(--sp-2);
		padding: var(--sp-2) var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		cursor: pointer;
	}
	.from label.sel {
		border-color: var(--accent);
		background: color-mix(in srgb, var(--accent) 8%, #fff);
	}
	.from input {
		grid-row: span 2;
	}
	.from span {
		font-size: var(--fs-xs);
		color: var(--text-dim);
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.list li {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		min-height: var(--target);
		border-bottom: 1px solid var(--panel-2);
	}
	.list a {
		flex: 1;
	}
	.tag {
		font-size: var(--fs-xs);
		padding: 1px 8px;
		border-radius: 999px;
		border: 1px solid var(--edge);
	}
	.tag.public {
		border-color: var(--good);
		color: var(--good);
	}
	.err {
		color: var(--bad);
	}
</style>
