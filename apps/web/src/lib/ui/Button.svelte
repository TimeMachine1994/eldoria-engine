<!--
	One button for the whole app. Exactly one `primary` per screen state (Von Restorff); `danger` for
	destructive actions. Always at least 48 px tall (Fitts). Works as a link when `href` is set.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	interface Props extends HTMLButtonAttributes {
		variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
		size?: 'md' | 'lg';
		href?: string;
		block?: boolean;
		busy?: boolean;
		children: Snippet;
		sub?: Snippet;
	}

	let { variant = 'secondary', size = 'md', href, block = false, busy = false, children, sub, disabled, ...rest }: Props = $props();
</script>

{#if href}
	<a class="btn {variant} {size}" class:block {href} aria-disabled={disabled || undefined}>
		<span class="label">{@render children()}</span>
		{#if sub}<span class="sub">{@render sub()}</span>{/if}
	</a>
{:else}
	<button class="btn {variant} {size}" class:block disabled={disabled || busy} aria-busy={busy || undefined} {...rest}>
		<span class="label">{@render children()}</span>
		{#if sub}<span class="sub">{@render sub()}</span>{/if}
	</button>
{/if}

<style>
	.btn {
		display: inline-flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		min-height: var(--target);
		min-width: var(--target);
		padding: var(--sp-2) var(--sp-4);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: var(--panel-2);
		color: var(--text);
		text-decoration: none;
		font-weight: 600;
		cursor: pointer;
		user-select: none;
		transition:
			transform var(--dur-instant) var(--ease-out),
			border-color var(--dur-fast),
			background var(--dur-fast);
	}
	.btn:hover {
		border-color: var(--accent);
	}
	.btn:active:not(:disabled) {
		transform: scale(0.97);
	}
	.btn:disabled,
	.btn[aria-disabled='true'] {
		opacity: 0.45;
		cursor: default;
	}
	.btn[aria-busy='true'] {
		cursor: progress;
	}
	.primary {
		background: var(--accent);
		border-color: var(--accent-strong);
		color: var(--on-accent);
	}
	.primary:hover {
		background: var(--accent-strong);
	}
	.ghost {
		background: transparent;
		border-color: transparent;
	}
	.danger {
		border-color: var(--bad);
		color: var(--bad);
	}
	.lg {
		min-height: 60px;
		font-size: var(--fs-lg);
	}
	.block {
		display: flex;
		width: 100%;
	}
	.sub {
		font-size: var(--fs-xs);
		font-weight: 400;
		opacity: 0.8;
	}
</style>
