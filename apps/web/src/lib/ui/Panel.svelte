<!-- A window in the game's style: cream body, blue title bar. One clear boundary per group (common region). -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title?: string;
		width?: 'sm' | 'md' | 'lg';
		actions?: Snippet;
		children: Snippet;
	}
	let { title, width = 'md', actions, children }: Props = $props();
</script>

<section class="panel {width}" aria-label={title}>
	{#if title}
		<header class="title-bar">
			<h2>{title}</h2>
			{#if actions}<div class="actions">{@render actions()}</div>{/if}
		</header>
	{/if}
	<div class="body">{@render children()}</div>
</section>

<style>
	.panel {
		background: var(--panel);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-lg);
		box-shadow: var(--elev-2);
		width: 100%;
		display: flex;
		flex-direction: column;
		overflow: hidden;
	}
	.sm {
		max-width: 420px;
	}
	.md {
		max-width: 560px;
	}
	.lg {
		max-width: 980px;
	}
	.title-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-2);
		padding: var(--sp-2) var(--sp-3);
		min-height: 44px;
		background: linear-gradient(var(--title-1), var(--title-2));
		border-bottom: var(--border) solid var(--edge);
	}
	.title-bar h2 {
		color: #fff;
		letter-spacing: 0.03em;
		text-shadow: 0 1px 0 #1d3f86;
	}
	.body {
		padding: var(--sp-4);
		overflow-y: auto;
	}
</style>
