<!--
	Edit one thing. A visual editor where one helps (maps, encounters, dialogue, scripts), the JSON for everything
	(Tesler: the full power stays one tab away). Problems for this item are listed right here, not only at publish.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import type { Campaign } from '@eldoria/schema';
	import SaveBar from '#lib/studio/SaveBar.svelte';
	import JsonEditor from '#lib/studio/JsonEditor.svelte';
	import TileGrid from '#lib/studio/TileGrid.svelte';
	import FieldMapEditor from '#lib/studio/FieldMapEditor.svelte';
	import EncounterEditor from '#lib/studio/EncounterEditor.svelte';
	import DialogueGraph from '#lib/studio/DialogueGraph.svelte';
	import ScriptEditor from '#lib/studio/ScriptEditor.svelte';
	import AiAssist from '#lib/studio/AiAssist.svelte';
	import { BATTLE_SWATCHES } from '#lib/studio/terrain.ts';
	import { deleteEntity, labelOf, saveEntity } from '#lib/studio/api.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	let value = $state<any>(untrack(() => structuredClone(data.value)));
	let revision = $state(untrack(() => data.revision));
	let entityId = $state(untrack(() => data.entityId));
	let dirty = $state(untrack(() => data.entityId === 'new'));
	let busy = $state(false);
	let message = $state('');
	let saveIssues = $state<string[]>([]);
	const VISUAL = ['fieldMaps', 'battleMaps', 'encounters', 'dialogues', 'scripts'];
	const AI: Record<string, string> = { scripts: 'script', dialogues: 'dialogues', quests: 'quests', npcs: 'npcs', encounters: 'encounters', cutscenes: 'cutscenes', battleMaps: 'battleMaps', fieldMaps: 'fieldMaps', monsters: 'monsters', choices: 'choices' };
	let editorKey = $state(0);
	function applyDraft(v: unknown) {
		const keepId = !data.singleton && entityId !== 'new' && v && typeof v === 'object' && 'id' in (v as object);
		value = keepId ? { ...(v as object), id: (value as { id: string }).id } : v;
		if (data.kind === 'scripts' && value && typeof value === 'object') value = { name: (value as { description?: string }).description?.slice(0, 60) || entityId, ...(value as object), id: (data.value as { id: string }).id };
		editorKey += 1;
		touch();
	}
	let tab = $state<'visual' | 'json'>(untrack(() => (VISUAL.includes(data.kind) ? 'visual' : 'json')));
	const base = $derived(`/studio/${data.campaign.id}`);
	const problems = $derived(data.issues.filter((i) => i.kind === data.kind && (i.entityId === entityId || data.singleton)));
	const touch = () => ((dirty = true), (message = ''));

	async function save() {
		busy = true;
		const r = await saveEntity(data.campaign.id, data.kind, entityId, $state.snapshot(value), revision);
		busy = false;
		if (!r.ok) {
			message = r.message;
			saveIssues = r.issues ?? [];
			return;
		}
		dirty = false;
		saveIssues = [];
		message = 'Saved.';
		revision = r.revision;
		if (r.entityId !== entityId && !data.singleton) {
			entityId = r.entityId;
			await goto(`${base}/${data.kind}/${encodeURIComponent(r.entityId)}`, { replaceState: true });
		}
	}
	async function remove() {
		if (!confirm(`Delete ${labelOf(value)}? Anything that points at it will show a problem.`)) return;
		if (await deleteEntity(data.campaign.id, data.kind, entityId)) goto(`${base}/${data.kind}`);
	}
	async function draftCampaign(): Promise<Campaign | null> {
		const res = await fetch(`/api/campaign-versions/${encodeURIComponent(`draft:${data.campaign.id}`)}`);
		if (!res.ok) return null;
		const { migrateCampaign } = await import('@eldoria/schema');
		return migrateCampaign(await res.json());
	}
	function beforeUnload(e: BeforeUnloadEvent) {
		if (dirty) e.preventDefault();
	}
</script>

<svelte:window onbeforeunload={beforeUnload} />

<header class="head">
	<p class="crumb"><a href="{base}/{data.kind}">{data.label}</a></p>
	<h1>{data.singleton ? data.label : labelOf(value) || entityId}</h1>
	{#if VISUAL.includes(data.kind)}
		<div class="tabs" role="tablist">
			<button role="tab" aria-selected={tab === 'visual'} class:sel={tab === 'visual'} onclick={() => (tab = 'visual')}>Visual</button>
			<button role="tab" aria-selected={tab === 'json'} class:sel={tab === 'json'} onclick={() => (tab = 'json')}>JSON</button>
		</div>
	{/if}
</header>

{#if problems.length}
	<ul class="problems" role="alert">
		{#each problems as p, i (i)}<li>{p.message}</li>{/each}
	</ul>
{/if}

{#if AI[data.kind]}
	<AiAssist campaignId={data.campaign.id} kind={AI[data.kind]} current={value} providers={data.ai} onApply={applyDraft} />
{/if}

{#key editorKey}
<div class="editor" role="tabpanel">
	{#if tab === 'json'}
		<JsonEditor bind:value onChange={touch} />
	{:else if data.kind === 'fieldMaps'}
		<FieldMapEditor bind:value onChange={touch} />
	{:else if data.kind === 'battleMaps'}
		<label class="f"><span>Name</span><input bind:value={value.name} oninput={touch} /></label>
		<TileGrid bind:rows={value.rows} swatches={BATTLE_SWATCHES} onChange={touch} size={34} />
	{:else if data.kind === 'encounters'}
		<EncounterEditor
			bind:value
			onChange={touch}
			maps={data.ctx.maps as never}
			monsters={data.ctx.monsters as never}
			storyMaps={data.ctx.storyMaps as never}
			campaign={draftCampaign}
		/>
	{:else if data.kind === 'dialogues'}
		<DialogueGraph bind:value onChange={touch} />
	{:else if data.kind === 'scripts'}
		<ScriptEditor bind:value onChange={touch} flags={data.ctx.flags as never} />
	{/if}
</div>
{/key}

<SaveBar {dirty} {busy} {message} issues={saveIssues} onSave={save}>
	{#snippet extra()}
		{#if !data.singleton && revision !== null}<button class="del" onclick={remove}>Delete</button>{/if}
	{/snippet}
</SaveBar>

<style>
	.head {
		display: flex;
		align-items: flex-end;
		gap: var(--sp-3);
		flex-wrap: wrap;
		margin-bottom: var(--sp-3);
	}
	.crumb {
		width: 100%;
		font-size: var(--fs-sm);
	}
	h1 {
		flex: 1;
	}
	.tabs {
		display: flex;
		gap: 4px;
		background: var(--panel-2);
		padding: 4px;
		border-radius: var(--radius);
	}
	.tabs button {
		min-height: 36px;
		min-width: 80px;
		border: 0;
		background: transparent;
		border-radius: var(--radius-sm);
		font-weight: 700;
		cursor: pointer;
	}
	.tabs .sel {
		background: #fff;
		color: var(--accent-strong);
	}
	.problems {
		margin: 0 0 var(--sp-3);
		padding: var(--sp-2) var(--sp-4);
		border: 1px solid var(--bad);
		border-radius: var(--radius);
		background: color-mix(in srgb, var(--bad) 8%, #fff);
		color: var(--bad);
		font-size: var(--fs-sm);
	}
	.editor {
		margin-bottom: var(--sp-3);
	}
	.f {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-weight: 600;
		font-size: var(--fs-sm);
		margin-bottom: var(--sp-2);
		max-width: 360px;
	}
	.f input {
		min-height: 40px;
		padding: 0 var(--sp-2);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
	}
	.del {
		min-height: var(--target);
		padding: 0 var(--sp-4);
		border: var(--border) solid var(--bad);
		border-radius: var(--radius);
		background: var(--panel);
		color: var(--bad);
		font-weight: 700;
		cursor: pointer;
	}
</style>
