<!--
	A GM script: the code, which hooks may call it, and a Run button that tries it in the same sandbox players use,
	with the campaign's flags at their defaults (or your own test values).
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import JsonEditor from './JsonEditor.svelte';

	type Hook = 'condition' | 'effect' | 'onBattleStart' | 'onRoundStart' | 'onUnitDefeated' | 'onUnitEntersZone' | 'checkWin' | 'ai';
	interface Props {
		value: { id: string; name: string; source: string; hooks: Hook[]; description?: string };
		onChange: () => void;
		flags: Record<string, unknown>;
	}
	let { value = $bindable(), onChange, flags }: Props = $props();
	let testInput = $state<{ flags: Record<string, unknown>; args: Record<string, unknown> }>(untrack(() => ({ flags: { ...flags }, args: {} })));
	let result = $state<string>('');
	let running = $state(false);
	let dts = $state('');
	const HOOKS: Array<[Hook, string]> = [
		['effect', 'An effect: { script: { id } } in dialogue, triggers and choices'],
		['condition', 'A condition: { script: id } in any "when"']
	];

	async function run() {
		running = true;
		const { loadSandbox, ELDORIA_DTS } = await import('@eldoria/sandbox');
		dts = ELDORIA_DTS;
		const sb = await loadSandbox();
		const t = performance.now();
		const r = sb.run(value.source, { flags: testInput.flags as Record<string, string>, quests: {}, args: testInput.args as Record<string, string>, seed: 12345 });
		const ms = Math.round(performance.now() - t);
		result = r.ok
			? `OK in ${ms} ms\nReturned: ${JSON.stringify(r.value)}\nEffects: ${JSON.stringify(r.effects, null, 1)}${r.logs.length ? `\nLog:\n${r.logs.join('\n')}` : ''}`
			: `Error after ${ms} ms: ${r.error}`;
		running = false;
	}
	function toggle(h: Hook, on: boolean) {
		value.hooks = on ? [...new Set([...value.hooks, h])] : value.hooks.filter((x) => x !== h);
		onChange();
	}
</script>

<div class="cols">
	<div class="stack">
		<label class="f"><span>Name</span><input bind:value={value.name} oninput={onChange} /></label>
		<label class="f"><span>What it does (for other GMs)</span><input bind:value={value.description} oninput={onChange} /></label>
		<fieldset>
			<legend>Can be used as</legend>
			{#each HOOKS as [h, label] (h)}
				<label class="check"><input type="checkbox" checked={value.hooks.includes(h)} onchange={(e) => toggle(h, e.currentTarget.checked)} /> {label}</label>
			{/each}
		</fieldset>
		<label class="f code"
			><span>Code: define <code>function run(ctx)</code></span>
			<textarea spellcheck="false" bind:value={value.source} oninput={onChange}></textarea></label
		>
	</div>
	<div class="stack">
		<h3>Try it</h3>
		<p class="dim small">Test flags and args. Runs in the player sandbox: 100 ms, no network, seeded dice.</p>
		<JsonEditor bind:value={testInput} />
		<button class="run" onclick={run} disabled={running}>{running ? 'Running…' : 'Run'}</button>
		{#if result}<pre class="out" class:bad={result.startsWith('Error')}>{result}</pre>{/if}
		<details ontoggle={async () => (dts ||= (await import('@eldoria/sandbox')).ELDORIA_DTS)}>
			<summary>What ctx offers</summary>
			<pre class="dts">{dts}</pre>
		</details>
	</div>
</div>

<style>
	.cols {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--sp-4);
	}
	.f {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-weight: 600;
		font-size: var(--fs-sm);
	}
	.f input {
		min-height: 40px;
		padding: 0 var(--sp-2);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		font-weight: 400;
	}
	fieldset {
		border: 1px solid var(--panel-2);
		border-radius: var(--radius);
		padding: var(--sp-2) var(--sp-3);
	}
	.check {
		display: flex;
		gap: var(--sp-2);
		font-size: var(--fs-sm);
		align-items: center;
		min-height: 32px;
	}
	.code textarea {
		min-height: 360px;
		font-family: ui-monospace, Menlo, monospace;
		font-size: 13px;
		padding: var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		font-weight: 400;
		tab-size: 2;
	}
	.stack :global(textarea:not(.code textarea)) {
		min-height: 160px;
	}
	.run {
		min-height: 44px;
		border: var(--border) solid var(--accent-strong);
		border-radius: var(--radius);
		background: var(--accent);
		color: #fff;
		font-weight: 700;
		cursor: pointer;
	}
	.out,
	.dts {
		white-space: pre-wrap;
		font-size: 12px;
		background: #fff;
		border: 1px solid var(--panel-2);
		border-radius: var(--radius-sm);
		padding: var(--sp-2);
		max-height: 300px;
		overflow: auto;
	}
	.out.bad {
		color: var(--bad);
	}
	.small {
		font-size: var(--fs-xs);
	}
</style>
