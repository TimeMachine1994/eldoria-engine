<!-- The gallery: cards with title, author and plays; one search box. Built-in campaigns lead (Jakob: start familiar). -->
<script lang="ts">
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Campaigns · Eldoria</title></svelte:head>

<div class="page">
	<header class="top">
		<a class="brand" href="/">ELDORIA</a>
		<nav class="row"><a href="/home">Home</a><a href="/studio">Studio</a></nav>
	</header>
	<main class="main">
		<div class="head">
			<h1>Campaigns</h1>
			<form role="search"><label><span class="visually-hidden">Search campaigns</span><input type="search" name="q" value={data.q} placeholder="Search by name or author" /></label></form>
		</div>
		{#if data.items.length}
			<ul class="cards">
				{#each data.items as c (c.versionId)}
					<li>
						<a class="card" href="/campaigns/{c.slug}">
							<h2>{c.title}</h2>
							<p class="by">by {c.author}{#if c.builtin} · <span class="tag">Official</span>{/if}</p>
							<p class="blurb">{c.blurb || 'No description yet.'}</p>
							{#if c.plays}<p class="plays">{c.plays} play{c.plays === 1 ? '' : 's'}</p>{/if}
						</a>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="dim">Nothing matches “{data.q}”.</p>
		{/if}
	</main>
</div>

<style>
	.page {
		min-height: 100dvh;
		background: var(--bg);
	}
	.top {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: var(--sp-3) var(--sp-4);
		background: var(--night-2);
	}
	.top a {
		color: #e9dcc0;
		text-decoration: none;
		padding: 0 var(--sp-2);
	}
	.brand {
		font-family: var(--font-display);
		letter-spacing: 0.12em;
		color: var(--gold-bright) !important;
	}
	.main {
		max-width: 1080px;
		margin: 0 auto;
		padding: var(--sp-4);
	}
	.head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: var(--sp-3);
		flex-wrap: wrap;
		margin-bottom: var(--sp-4);
	}
	input {
		min-height: var(--target);
		min-width: 280px;
		padding: 0 var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
	}
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
		gap: var(--sp-4);
	}
	.card {
		display: flex;
		flex-direction: column;
		gap: var(--sp-1);
		height: 100%;
		padding: var(--sp-4);
		background: var(--panel);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-lg);
		text-decoration: none;
		color: var(--text);
		box-shadow: var(--elev-1);
		transition: transform var(--dur-fast) var(--ease-out);
	}
	.card:hover {
		transform: translateY(-2px);
		border-color: var(--accent);
	}
	.by,
	.plays {
		font-size: var(--fs-sm);
		color: var(--text-dim);
	}
	.blurb {
		flex: 1;
	}
	.tag {
		color: var(--gold);
		font-weight: 700;
	}
</style>
