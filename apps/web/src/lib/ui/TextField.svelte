<!-- A labelled input. The label sits above the box (proximity); errors show under it in words. -->
<script lang="ts">
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props extends HTMLInputAttributes {
		label: string;
		error?: string | null;
		hint?: string;
		value?: string;
	}
	let { label, error = null, hint, value = $bindable(''), id, ...rest }: Props = $props();
	const uid = $props.id();
	const inputId = $derived(id ?? `f-${uid}`);
</script>

<div class="field" class:invalid={!!error}>
	<label for={inputId}>{label}</label>
	<input id={inputId} bind:value aria-invalid={!!error || undefined} aria-describedby={error || hint ? `${inputId}-msg` : undefined} {...rest} />
	{#if error}
		<p class="msg error" id="{inputId}-msg" role="alert">{error}</p>
	{:else if hint}
		<p class="msg" id="{inputId}-msg">{hint}</p>
	{/if}
</div>

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: var(--sp-1);
	}
	label {
		font-weight: 600;
		font-size: var(--fs-sm);
	}
	input {
		min-height: var(--target);
		padding: var(--sp-2) var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: #fff;
		color: var(--text);
	}
	input:focus-visible {
		outline: none;
		border-color: var(--accent);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent);
	}
	.invalid input {
		border-color: var(--bad);
	}
	.msg {
		font-size: var(--fs-xs);
		color: var(--text-dim);
	}
	.error {
		color: var(--bad);
	}
</style>
