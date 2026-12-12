<!--
	The assistant: describe what you want, get a checked draft, then Apply it to the editor (you still Save). Drafts
	never apply themselves (control stays with the GM). Unresolved problems are shown before you apply.
-->
<script lang="ts">
	interface Props {
		campaignId: string;
		kind: string;
		current: unknown;
		providers: Array<{ id: string; name: string; defaultModel: string }>;
		onApply: (value: unknown) => void;
	}
	let { campaignId, kind, current, providers, onApply }: Props = $props();
	let open = $state(false);
	let provider = $state('');
	let model = $state('');
	let prompt = $state('');
	let busy = $state(false);
	let result = $state<{ value: unknown; notes: string[]; attempts: number } | null>(null);
	let error = $state('');
	let changeCurrent = $state(true);

	$effect(() => {
		if (!provider && providers[0]) provider = localStorage.getItem('ai.provider') ?? providers[0].id;
	});
	$effect(() => {
		const p = providers.find((x) => x.id === provider);
		if (p) model = localStorage.getItem(`ai.model.${p.id}`) ?? p.defaultModel;
	});
	const PLACEHOLDER: Record<string, string> = {
		script: 'When the party has 100 gold or more, open the "rich_patron" quest and roll a d20 for a bonus.',
		dialogues: 'A nervous ferryman who will take the party across only if they paid the toll or met his daughter.',
		quests: 'Find the missing caravan on the north road; three goals; reward 150 gold.',
		battleMaps: 'A narrow bridge over a river with ruins on the east bank and undergrowth on the west.',
		fieldMaps: 'A small fishing village by a lake, with a dock and three houses.',
		encounters: 'Four ghouls ambush the party in the ruins; the party starts on the west side.',
		npcs: 'A dwarven smith who sells axes and hates the guild.',
		cutscenes: 'The party arrives at the gate; the captain stops them and asks their business.',
		monsters: 'A swamp troll, CR 3, slow but tough, with two claws and a bite.',
		choices: 'Spare or arrest the thief caught in the market.'
	};

	async function run() {
		busy = true;
		error = '';
		result = null;
		localStorage.setItem('ai.provider', provider);
		localStorage.setItem(`ai.model.${provider}`, model);
		const res = await fetch(`/api/ai/${kind}`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ campaignId, provider, model, prompt, current: changeCurrent ? current : undefined })
		});
		const body = await res.json().catch(() => ({ message: `Failed (${res.status}).` }));
		busy = false;
		if (!res.ok) return (error = body.message ?? 'The assistant failed.');
		result = body;
	}
</script>

<div class="ai">
	<button class="toggle" aria-expanded={open} onclick={() => (open = !open)}>✦ Assistant</button>
	{#if open}
		<div class="panel">
			{#if !providers.length}
				<p>Add an AI provider key in <a href="/settings">Settings</a> to draft with the assistant. Your provider bills you directly.</p>
			{:else}
				<div class="row">
					<label class="f"
						><span>Provider</span>
						<select bind:value={provider}>{#each providers as p (p.id)}<option value={p.id}>{p.name}</option>{/each}</select></label
					>
					<label class="f"><span>Model</span><input bind:value={model} /></label>
				</div>
				<label class="f"><span>Describe it</span><textarea bind:value={prompt} rows="4" maxlength="4000" placeholder={PLACEHOLDER[kind] ?? ''}></textarea></label>
				<label class="check"><input type="checkbox" bind:checked={changeCurrent} /> Start from what is in the editor</label>
				<button class="go" disabled={busy || !prompt.trim()} onclick={run}>{busy ? 'Drafting and checking…' : 'Draft it'}</button>
				{#if error}<p class="err" role="alert">{error}</p>{/if}
				{#if result}
					{#if result.notes.length}
						<div class="warn" role="alert">
							<p><b>Still has problems after {result.attempts} tries:</b></p>
							<ul>{#each result.notes as n (n)}<li>{n}</li>{/each}</ul>
						</div>
					{:else}
						<p class="good">Checked{result.attempts > 1 ? ` (fixed in ${result.attempts} tries)` : ''}. Look it over, then apply.</p>
					{/if}
					<pre class="preview">{JSON.stringify(result.value, null, 2)}</pre>
					<div class="row">
						<button class="go" onclick={() => (onApply(result!.value), (result = null), (open = false))}>Apply to the editor</button>
						<button onclick={() => (result = null)}>Discard</button>
					</div>
				{/if}
			{/if}
		</div>
	{/if}
</div>

<style>
	.ai {
		margin-bottom: var(--sp-3);
	}
	.toggle {
		min-height: 40px;
		padding: 0 var(--sp-3);
		border: var(--border) solid var(--gold);
		border-radius: var(--radius);
		background: var(--highlight);
		font-weight: 700;
		cursor: pointer;
	}
	.panel {
		margin-top: var(--sp-2);
		padding: var(--sp-3);
		background: var(--panel);
		border: var(--border) solid var(--gold);
		border-radius: var(--radius);
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.row {
		display: flex;
		gap: var(--sp-2);
		flex-wrap: wrap;
	}
	.f {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: var(--fs-sm);
		font-weight: 600;
		flex: 1;
	}
	.f input,
	.f select,
	.f textarea {
		min-height: 40px;
		padding: var(--sp-2);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		font-weight: 400;
		background: #fff;
	}
	.check {
		display: flex;
		gap: var(--sp-2);
		align-items: center;
		font-size: var(--fs-sm);
	}
	button {
		min-height: 40px;
		padding: 0 var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		background: var(--panel-2);
		cursor: pointer;
		font-weight: 600;
	}
	.go {
		background: var(--accent);
		border-color: var(--accent-strong);
		color: #fff;
	}
	.go:disabled {
		opacity: 0.5;
	}
	.preview {
		max-height: 320px;
		overflow: auto;
		background: #fff;
		border: 1px solid var(--panel-2);
		padding: var(--sp-2);
		font-size: 12px;
		border-radius: var(--radius-sm);
	}
	.err {
		color: var(--bad);
	}
	.good {
		color: var(--good);
	}
	.warn {
		color: var(--warn);
		font-size: var(--fs-sm);
	}
</style>
