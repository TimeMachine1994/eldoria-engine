<!-- The moderation queue: newest first; three actions from mildest to strongest. -->
<script lang="ts">
	import { enhance } from '$app/forms';
	import { Panel } from '#lib/ui/index.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Reports · Eldoria</title></svelte:head>

<main class="wrap">
	<Panel title="Open reports ({data.reports.length})" width="lg">
		{#if data.reports.length}
			<ul class="list">
				{#each data.reports as r (r.id)}
					<li>
						<div>
							<a href="/campaigns/{r.slug}"><b>{r.title}</b></a> <span class="dim">({r.visibility})</span>
							<p><b>{r.reason}</b>{r.note ? `: ${r.note}` : ''}</p>
							<p class="dim small">{new Date(r.createdAt).toLocaleString()}</p>
						</div>
						<form method="POST" use:enhance class="row">
							<input type="hidden" name="id" value={r.id} />
							<button name="action" value="dismiss">Dismiss</button>
							<button name="action" value="unlist">Take out of the gallery</button>
							<button name="action" value="remove" class="danger">Remove</button>
						</form>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="dim">Nothing to review.</p>
		{/if}
	</Panel>
</main>

<style>
	.wrap {
		padding: var(--sp-4);
		display: grid;
		place-items: start center;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.list li {
		display: flex;
		justify-content: space-between;
		gap: var(--sp-3);
		padding: var(--sp-3) 0;
		border-bottom: 1px solid var(--panel-2);
	}
	button {
		min-height: 40px;
		padding: 0 var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		background: var(--panel-2);
		cursor: pointer;
	}
	.danger {
		border-color: var(--bad);
		color: var(--bad);
	}
	.small {
		font-size: var(--fs-xs);
	}
</style>
