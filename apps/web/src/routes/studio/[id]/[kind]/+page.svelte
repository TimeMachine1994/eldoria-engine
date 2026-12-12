<!-- One kind of thing (maps, quests, ...): a searchable list and a New button. -->
<script lang="ts">
	import { goto } from '$app/navigation';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let q = $state('');
	let newId = $state('');
	const shown = $derived(data.items.filter((i) => !q || `${i.label} ${i.id}`.toLowerCase().includes(q.toLowerCase())));
	const base = $derived(`/studio/${data.campaign.id}/${data.kind}`);
	const idOk = $derived(/^[a-z0-9][a-z0-9_.-]*$/i.test(newId) && !data.items.some((i) => i.id === newId));
	const problems = $derived(new Set(data.issues.filter((i) => i.kind === data.kind).map((i) => i.entityId)));
</script>

<header class="head">
	<h1>{data.label}</h1>
	<form class="new" onsubmit={(e) => (e.preventDefault(), idOk && goto(`${base}/new?newId=${encodeURIComponent(newId)}`))}>
		<label><span class="visually-hidden">New id</span><input bind:value={newId} placeholder="new_id" pattern="[A-Za-z0-9][A-Za-z0-9_.\-]*" /></label>
		<button class="btn" disabled={!idOk}>New</button>
	</form>
</header>
{#if data.items.length > 8}
	<label class="search"><span class="visually-hidden">Search</span><input type="search" bind:value={q} placeholder="Search {data.label.toLowerCase()}" /></label>
{/if}
{#if shown.length}
	<ul class="list">
		{#each shown as i (i.id)}
			<li>
				<a href="{base}/{encodeURIComponent(i.id)}"><b>{i.label}</b> <span class="dim">{i.id}</span></a>
				{#if problems.has(i.id)}<span class="bad">problem</span>{/if}
			</li>
		{/each}
	</ul>
{:else}
	<p class="dim">{data.items.length ? 'Nothing matches.' : 'None yet. Type an id above and press New.'}</p>
{/if}

<style>
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-3);
		margin-bottom: var(--sp-3);
	}
	.new {
		display: flex;
		gap: var(--sp-2);
	}
	input {
		min-height: 44px;
		padding: 0 var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: #fff;
	}
	.search input {
		width: 100%;
		margin-bottom: var(--sp-3);
	}
	.btn {
		min-height: 44px;
		padding: 0 var(--sp-4);
		border: var(--border) solid var(--accent-strong);
		border-radius: var(--radius);
		background: var(--accent);
		color: #fff;
		font-weight: 700;
		cursor: pointer;
	}
	.btn:disabled {
		opacity: 0.5;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		background: var(--panel);
		border: 1px solid var(--panel-2);
		border-radius: var(--radius);
	}
	.list li {
		display: flex;
		align-items: center;
		border-bottom: 1px solid var(--panel-2);
	}
	.list a {
		flex: 1;
		padding: var(--sp-2) var(--sp-3);
		min-height: var(--target);
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		text-decoration: none;
		color: var(--text);
	}
	.list a:hover {
		background: #fff;
	}
	.bad {
		color: var(--bad);
		font-size: var(--fs-xs);
		font-weight: 700;
		padding-right: var(--sp-3);
	}
</style>
