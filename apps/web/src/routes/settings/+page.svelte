<!-- Account and AI keys. Keys are write-only: after saving, only the provider and the last 4 characters show. -->
<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button, Panel, TextField } from '#lib/ui/index.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Settings · Eldoria</title></svelte:head>

<div class="page">
	<header class="top"><a class="brand" href="/home">ELDORIA</a><span>Settings</span></header>
	<main class="main">
		<Panel title="Account">
			<form method="POST" action="?/name" class="stack" use:enhance>
				<p class="dim">{data.email}</p>
				<TextField label="Name other players see" name="displayName" value={data.displayName} error={form?.nameError} />
				{#if form?.nameSaved}<p role="status" class="good">Saved.</p>{/if}
				<Button type="submit">Save name</Button>
			</form>
		</Panel>
		<Panel title="AI assistant keys">
			<div class="stack">
				<p class="dim">The Studio's assistant uses your own key and your provider bills you. Keys are encrypted on our server and never sent back to your browser.</p>
				{#if data.keys.length}
					<ul class="keys">
						{#each data.keys as k (k.id)}
							<li>
								<span><b>{data.providers.find((p) => p.id === k.provider)?.name}</b> · …{k.keyLast4}</span>
								<form method="POST" action="?/removeKey" use:enhance><input type="hidden" name="id" value={k.id} /><button class="link">Remove</button></form>
							</li>
						{/each}
					</ul>
				{/if}
				<form method="POST" action="?/addKey" class="stack" use:enhance>
					<label class="f"
						><span>Provider</span>
						<select name="provider">
							{#each data.providers as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
						</select></label
					>
					<TextField label="API key" name="key" type="password" autocomplete="off" placeholder="Paste your key" error={form?.keyError} hint="Adding a key for a provider replaces the old one." />
					{#if form?.keySaved}<p role="status" class="good">Key saved.</p>{/if}
					<Button type="submit" variant="primary">Save key</Button>
				</form>
			</div>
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
	.keys {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.keys li {
		display: flex;
		justify-content: space-between;
		align-items: center;
		min-height: var(--target);
		border-bottom: 1px solid var(--panel-2);
	}
	.f {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-weight: 600;
		font-size: var(--fs-sm);
	}
	.f select {
		min-height: var(--target);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		padding: 0 var(--sp-2);
	}
	.link {
		background: none;
		border: 0;
		color: var(--bad);
		cursor: pointer;
		min-height: 40px;
	}
	.good {
		color: var(--good);
	}
</style>
