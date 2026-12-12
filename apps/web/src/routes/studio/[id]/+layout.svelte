<!--
	The studio frame: navigation grouped by job (world, story, people, battle, system) so each group stays small
	(chunking, Miller), the validation count always visible (no surprises at publish), and Playtest as the one
	primary action. Below 1024 px the studio is read-only: painting maps needs room (decision in the plan).
-->
<script lang="ts">
	import { page } from '$app/state';
	import { enhance } from '$app/forms';
	import { KIND_LABELS } from '@eldoria/schema';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	const GROUPS: Array<[string, Array<keyof typeof KIND_LABELS>]> = [
		['World', ['fieldMaps', 'battleMaps', 'encounters']],
		['Story', ['quests', 'choices', 'cutscenes', 'storyMaps', 'flags', 'fieldFlags']],
		['People', ['npcs', 'dialogues', 'premadeHeroes', 'campTalks']],
		['Gear and foes', ['monsters', 'items', 'shops']],
		['More', ['codex', 'scripts', 'assets', 'disclosure']]
	];
	const base = $derived(`/studio/${data.campaign.id}`);
	const errors = $derived(data.issues.filter((i) => i.severity === 'error').length);
	const at = (k: string) => page.url.pathname === `${base}/${k}` || page.url.pathname.startsWith(`${base}/${k}/`);
	let busy = $state(false);
</script>

<svelte:head><title>{data.campaign.title} · Studio</title></svelte:head>

<div class="studio">
	<header class="bar">
		<a class="brand" href="/studio">Studio</a>
		<a class="title" href={base}>{data.campaign.title}</a>
		<span class="tag {data.campaign.visibility}">{data.campaign.visibility}</span>
		<a class="check" class:bad={errors > 0} href="{base}#problems">{errors ? `${errors} problem${errors === 1 ? '' : 's'}` : 'No problems'}</a>
		<form method="POST" action="{base}?/playtest" use:enhance={() => {
			busy = true;
			return async ({ update }) => {
				await update();
				busy = false;
			};
		}}>
			<button class="primary" disabled={busy || errors > 0} title={errors ? 'Fix the problems first' : 'Play the draft as it is now'}>{busy ? 'Starting…' : 'Playtest'}</button>
		</form>
	</header>
	<p class="narrow-note" role="note">Editing works on a tablet or a computer (1024 px or wider). Here you can look around.</p>
	<div class="body">
		<nav class="nav" aria-label="Campaign parts">
			<a href={base} class:on={page.url.pathname === base}>Overview</a>
			{#each GROUPS as [label, kinds] (label)}
				<p class="group">{label}</p>
				{#each kinds as k (k)}
					<a href="{base}/{k}" class:on={at(k)}>
						{KIND_LABELS[k]}
						{#if data.counts[k] !== undefined}<span class="n">{data.counts[k]}</span>{/if}
						{#if data.issues.some((i) => i.kind === k)}<span class="dot" title="Has problems"></span>{/if}
					</a>
				{/each}
			{/each}
		</nav>
		<main class="content">{@render children()}</main>
	</div>
</div>

<style>
	.studio {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
		background: var(--bg);
	}
	.bar {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		padding: var(--sp-2) var(--sp-4);
		background: var(--night-2);
		color: #e9dcc0;
		position: sticky;
		top: 0;
		z-index: 10;
	}
	.bar a {
		color: #e9dcc0;
		text-decoration: none;
	}
	.brand {
		font-family: var(--font-display);
		color: var(--gold-bright) !important;
		letter-spacing: 0.1em;
	}
	.title {
		font-weight: 700;
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.tag {
		font-size: var(--fs-xs);
		padding: 1px 8px;
		border-radius: 999px;
		border: 1px solid currentColor;
	}
	.check {
		font-size: var(--fs-sm);
		padding: 4px 10px;
		border-radius: 999px;
		background: rgba(99, 212, 113, 0.18);
	}
	.check.bad {
		background: rgba(229, 83, 61, 0.3);
		font-weight: 700;
	}
	.primary {
		min-height: 40px;
		padding: 0 var(--sp-4);
		border: var(--border) solid var(--accent-strong);
		border-radius: var(--radius);
		background: var(--accent);
		color: #fff;
		font-weight: 700;
		cursor: pointer;
	}
	.primary:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.narrow-note {
		display: none;
		padding: var(--sp-2) var(--sp-4);
		background: var(--highlight);
		font-size: var(--fs-sm);
	}
	.body {
		flex: 1;
		display: grid;
		grid-template-columns: 220px 1fr;
		min-height: 0;
	}
	.nav {
		display: flex;
		flex-direction: column;
		padding: var(--sp-3) var(--sp-2);
		gap: 2px;
		border-right: 1px solid var(--panel-2);
		background: var(--panel);
		overflow-y: auto;
	}
	.nav a {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		padding: 6px var(--sp-3);
		min-height: 36px;
		border-radius: var(--radius-sm);
		text-decoration: none;
		color: var(--text);
		font-size: var(--fs-sm);
	}
	.nav a.on {
		background: color-mix(in srgb, var(--accent) 14%, #fff);
		color: var(--accent-strong);
		font-weight: 700;
	}
	.n {
		margin-left: auto;
		font-size: var(--fs-xs);
		color: var(--text-dim);
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--bad);
	}
	.group {
		margin-top: var(--sp-3);
		padding: 0 var(--sp-3);
		font-size: var(--fs-xs);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--text-dim);
	}
	.content {
		padding: var(--sp-4);
		min-width: 0;
		overflow: auto;
	}
	@media (max-width: 1023px) {
		.narrow-note {
			display: block;
		}
		.body {
			grid-template-columns: 1fr;
		}
		.nav {
			flex-direction: row;
			flex-wrap: wrap;
			border-right: 0;
			border-bottom: 1px solid var(--panel-2);
		}
		.group {
			display: none;
		}
		.content :global(.save-area) {
			display: none;
		}
	}
</style>
