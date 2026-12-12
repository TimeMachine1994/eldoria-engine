<!--
	The encyclopedia: one search box first (most players look up one word), then category chips. Rules are always
	open; monsters, people and places open when met. Campaign lore entries (Studio → Encyclopedia) join in.
-->
<script lang="ts">
	import { CATEGORIES, search, visible, type CodexEntry } from '@eldoria/engine/rpg/codex';
	import type { GameController } from './controller.svelte';

	let { game: ctl }: { game: GameController } = $props();
	let q = $state('');
	let cat = $state<string>('rules');
	let open = $state<CodexEntry | null>(null);
	const unlocked = $derived.by(() => {
		void ctl.tick;
		return ctl.session.state.codex;
	});
	const lore = $derived<CodexEntry[]>(
		ctl.campaign.codex.map((e) => ({
			id: e.id,
			category: (e.tab === 'monsters' ? 'monsters' : e.tab === 'people' ? 'people' : e.tab === 'places' ? 'places' : 'rules') as CodexEntry['category'],
			title: e.title,
			summary: e.body.split('\n')[0].slice(0, 120),
			body: e.body.split(/\n\n+/),
			keywords: [],
			locked: 'always-open'
		}))
	);
	const list = $derived(q.trim() ? [...search(q, unlocked), ...lore.filter((e) => e.title.toLowerCase().includes(q.toLowerCase()))] : [...visible(unlocked), ...lore].filter((e) => e.category === cat));
</script>

{#if open}
	<article class="entry">
		<button class="back" onclick={() => (open = null)}>‹ Back</button>
		<h3>{open.title}</h3>
		<p class="dim">{open.summary}</p>
		{#each open.body as p (p)}<p>{p}</p>{/each}
		{#if open.houseRule}<p class="tag">House rule {open.houseRule}</p>{/if}
	</article>
{:else}
	<label class="search"><span class="visually-hidden">Search the encyclopedia</span><input type="search" bind:value={q} placeholder="Search: flanking, prone, ghoul…" /></label>
	{#if !q.trim()}
		<div class="chips" role="tablist" aria-label="Categories">
			{#each CATEGORIES as c (c.id)}<button role="tab" aria-selected={cat === c.id} class:on={cat === c.id} onclick={() => (cat = c.id)}>{c.label}</button>{/each}
		</div>
	{/if}
	<ul class="list">
		{#each list as e (e.id)}
			<li><button onclick={() => (open = e)}><b>{e.title}</b><span class="dim">{e.summary}</span></button></li>
		{:else}
			<li class="dim">{q ? 'Nothing found.' : 'Nothing here yet: you meet these on the road.'}</li>
		{/each}
	</ul>
{/if}

<style>
	.search input {
		width: 100%;
		min-height: var(--target);
		padding: 0 var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		margin: var(--sp-2) 0;
	}
	.chips button {
		min-height: 36px;
		padding: 0 var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: 999px;
		background: var(--panel-2);
		cursor: pointer;
		font-size: var(--fs-sm);
	}
	.chips .on {
		background: var(--accent);
		border-color: var(--accent-strong);
		color: #fff;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		max-height: 50vh;
		overflow-y: auto;
	}
	.list button {
		width: 100%;
		text-align: left;
		display: flex;
		flex-direction: column;
		padding: var(--sp-2);
		border: 0;
		border-bottom: 1px solid var(--panel-2);
		background: none;
		cursor: pointer;
		min-height: var(--target);
	}
	.list button:hover {
		background: #fff;
	}
	.entry {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.back {
		align-self: flex-start;
		background: none;
		border: 0;
		color: var(--accent);
		font-weight: 700;
		cursor: pointer;
		min-height: 36px;
	}
	.tag {
		font-size: var(--fs-xs);
		color: var(--gold);
	}
</style>
