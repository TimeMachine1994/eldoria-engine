<!-- Save with Ctrl/Cmd+S or the button; the state is always visible (saved, unsaved, error), so no edit is lost silently. -->
<script lang="ts">
	interface Props {
		dirty: boolean;
		busy: boolean;
		message?: string;
		issues?: string[];
		onSave: () => void;
		extra?: import('svelte').Snippet;
	}
	let { dirty, busy, message = '', issues = [], onSave, extra }: Props = $props();
	function onKey(e: KeyboardEvent) {
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
			e.preventDefault();
			if (dirty && !busy) onSave();
		}
	}
</script>

<svelte:window onkeydown={onKey} />

<div class="save-area">
	<div class="row">
		<button class="save" disabled={!dirty || busy} onclick={onSave} aria-keyshortcuts="Control+S Meta+S">{busy ? 'Saving…' : dirty ? 'Save' : 'Saved'}</button>
		{#if extra}{@render extra()}{/if}
		{#if message}<span class="msg" role="status">{message}</span>{/if}
	</div>
	{#if issues.length}
		<ul class="issues" role="alert">
			{#each issues as i (i)}<li>{i}</li>{/each}
		</ul>
	{/if}
</div>

<style>
	.save-area {
		position: sticky;
		bottom: 0;
		z-index: 3;
		padding: var(--sp-2) 0;
		background: linear-gradient(transparent, var(--bg) 30%);
	}
	.row {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
	}
	.save {
		min-height: var(--target);
		min-width: 110px;
		border: var(--border) solid var(--accent-strong);
		border-radius: var(--radius);
		background: var(--accent);
		color: #fff;
		font-weight: 700;
		cursor: pointer;
	}
	.save:disabled {
		background: var(--panel-2);
		color: var(--text-dim);
		border-color: var(--edge);
		cursor: default;
	}
	.msg {
		font-size: var(--fs-sm);
	}
	.issues {
		margin: var(--sp-2) 0 0;
		padding: var(--sp-2) var(--sp-4);
		background: color-mix(in srgb, var(--bad) 10%, #fff);
		border: 1px solid var(--bad);
		border-radius: var(--radius);
		color: var(--bad);
		font-size: var(--fs-sm);
	}
</style>
