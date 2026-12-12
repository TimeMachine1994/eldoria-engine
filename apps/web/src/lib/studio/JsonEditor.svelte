<!--
	The fallback editor for any part of a campaign: the JSON with live parse errors, checked against the schema on
	save. Postel: tolerant while typing, strict when saving.
-->
<script lang="ts">
	let { value = $bindable(), onChange }: { value: unknown; onChange?: () => void } = $props();
	let text = $state(JSON.stringify(value, null, 2));
	let parseError = $state('');
	$effect(() => {
		const outside = JSON.stringify(value, null, 2);
		try {
			if (JSON.stringify(JSON.parse(text), null, 2) !== outside) text = outside;
		} catch {
			/* keep the user's half-typed text */
		}
	});
	function input(e: Event) {
		text = (e.currentTarget as HTMLTextAreaElement).value;
		try {
			value = JSON.parse(text);
			parseError = '';
			onChange?.();
		} catch (err) {
			parseError = (err as Error).message;
		}
	}
</script>

<label class="wrap">
	<span class="visually-hidden">JSON</span>
	<textarea spellcheck="false" value={text} oninput={input} aria-invalid={!!parseError}></textarea>
</label>
{#if parseError}<p class="err" role="alert">Not valid JSON yet: {parseError}</p>{/if}

<style>
	.wrap {
		display: block;
	}
	textarea {
		width: 100%;
		min-height: 420px;
		font-family: ui-monospace, 'SF Mono', Menlo, monospace;
		font-size: 13px;
		line-height: 1.5;
		padding: var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: #fff;
		tab-size: 2;
	}
	textarea[aria-invalid='true'] {
		border-color: var(--bad);
	}
	.err {
		color: var(--bad);
		font-size: var(--fs-sm);
	}
</style>
