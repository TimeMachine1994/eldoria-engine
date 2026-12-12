<!--
	Home. The one big card is "Continue" (Zeigarnik: the unfinished run is what players remember), with
	the place and party so it is recognised, not recalled. Everything else is secondary and chunked into
	three groups: your runs, learn, build.
-->
<script lang="ts">
	import { Button, Panel } from '#lib/ui/index.ts';
	import { ago, playTime } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Home · Eldoria</title></svelte:head>

<div class="page">
	<header class="top">
		<a class="brand" href="/home">ELDORIA</a>
		<nav class="row" aria-label="Account">
			<a href="/campaigns">Campaigns</a>
			<a href="/studio">Studio</a>
			<a href="/settings">Settings</a>
			<form method="POST" action="/logout"><button class="link">Sign out</button></form>
		</nav>
	</header>

	<main class="stack main">
		<h1>Welcome back, {data.displayName}.</h1>

		{#if data.continueRun}
			<section class="hero-card" aria-labelledby="continue-h">
				<div class="stack tight">
					<p class="eyebrow">Continue</p>
					<h2 id="continue-h">{data.continueRun.name}</h2>
					<p class="dim">{data.continueRun.place} · {playTime(data.continueRun.playSeconds)} played</p>
					{#if data.continueRun.partyNames.length}<p class="dim">{data.continueRun.partyNames.join(' · ')}</p>{/if}
				</div>
				<Button variant="primary" size="lg" href="/play/{data.continueRun.id}">Continue</Button>
			</section>
		{:else}
			<section class="hero-card" aria-labelledby="start-h">
				<div class="stack tight">
					<p class="eyebrow">Your first run</p>
					<h2 id="start-h">The Eldoria campaign</h2>
					<p class="dim">Make a party of four, walk the walled city and fight with d20 dice on a square grid.</p>
				</div>
				<Button variant="primary" size="lg" href={data.tutorialDone ? '/runs/new' : '/runs/new?campaign=builtin:tutorial&tutorial=1'}>Start playing</Button>
			</section>
		{/if}

		<div class="grid">
			<Panel title="Your runs">
				{#if data.runs.length}
					<ul class="list">
						{#each data.runs as r (r.id)}
							<li>
								<a href="/play/{r.id}">{r.name}</a>
								<span class="dim">{r.completed ? 'Finished' : ago(new Date(r.lastPlayedAt))}</span>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="dim">No runs yet. Your saves live in your account, on every device.</p>
				{/if}
				<div class="row end"><Button href="/runs/new">New run</Button></div>
			</Panel>
			<Panel title="Learn">
				<p class="dim">A 10-minute playable tutorial. It shows each control when you need it.</p>
				<div class="row end"><Button href="/runs/new?campaign=builtin:tutorial&tutorial=1">{data.tutorialDone ? 'Replay tutorial' : 'Learn to play'}</Button></div>
			</Panel>
			<Panel title="Build">
				<p class="dim">Fork Eldoria or start blank. Paint maps, write dialogue, stage battles, then share a link.</p>
				<div class="row end"><Button href="/studio">Open the Studio</Button></div>
			</Panel>
		</div>
	</main>
</div>

<style>
	.page {
		min-height: 100dvh;
		background: linear-gradient(180deg, var(--night-2) 0, var(--night-2) 180px, var(--bg) 180px);
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-3);
		padding: var(--sp-3) var(--sp-4);
		color: #e9dcc0;
		max-width: 1080px;
		margin: 0 auto;
	}
	.top a,
	.link {
		color: #e9dcc0;
		text-decoration: none;
		min-height: var(--target);
		display: inline-flex;
		align-items: center;
		padding: 0 var(--sp-2);
	}
	.link {
		background: none;
		border: 0;
		cursor: pointer;
	}
	.brand {
		font-family: var(--font-display);
		letter-spacing: 0.12em;
		color: var(--gold-bright) !important;
		font-size: var(--fs-lg);
	}
	.main {
		max-width: 1080px;
		margin: 0 auto;
		padding: var(--sp-2) var(--sp-4) var(--sp-7);
		gap: var(--sp-4);
	}
	h1 {
		color: #fff;
	}
	.hero-card {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-4);
		padding: var(--sp-5);
		background: var(--panel);
		border: var(--border) solid var(--gold);
		border-radius: var(--radius-lg);
		box-shadow: var(--elev-2);
	}
	.eyebrow {
		color: var(--gold);
		font-size: var(--fs-xs);
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.tight {
		gap: var(--sp-1);
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
		gap: var(--sp-4);
		align-items: start;
	}
	.list {
		list-style: none;
		margin: 0 0 var(--sp-3);
		padding: 0;
		display: flex;
		flex-direction: column;
	}
	.list li {
		display: flex;
		justify-content: space-between;
		align-items: center;
		min-height: var(--target);
		border-bottom: 1px solid var(--panel-2);
	}
	.end {
		justify-content: flex-end;
		margin-top: var(--sp-3);
	}
</style>
