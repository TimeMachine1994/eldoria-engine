<!--
	Overview: the campaign's name and start, every problem in one list (each a link to the part to fix), and
	publishing. Problems block Playtest and Publish, so the list sits first (serial position).
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import { KIND_LABELS, type CampaignInput } from '@eldoria/schema';
	import { Panel } from '#lib/ui/index.ts';
	import SaveBar from '#lib/studio/SaveBar.svelte';
	import { saveEntity } from '#lib/studio/api.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	type MetaT = CampaignInput['meta'];
	let meta = $state<MetaT>(untrack(() => structuredClone(data.meta?.data as MetaT)));
	let revision = $state(untrack(() => data.meta?.revision ?? null));
	let dirty = $state(false);
	let busy = $state(false);
	let message = $state('');
	let issues = $state<string[]>([]);
	const base = $derived(`/studio/${data.campaign.id}`);
	const spawns = $derived(data.maps.find((m) => m.id === meta.start.map)?.spawns ?? []);
	const touch = () => (dirty = true);

	async function save() {
		busy = true;
		const r = await saveEntity(data.campaign.id, 'meta', '_', meta, revision);
		busy = false;
		if (r.ok) {
			revision = r.revision;
			dirty = false;
			message = 'Saved.';
			issues = [];
		} else {
			message = r.message;
			issues = r.issues ?? [];
		}
	}
	function toggleMode(m: 'custom' | 'haterades', on: boolean) {
		const set = new Set(meta.party.modes);
		if (on) set.add(m);
		else set.delete(m);
		meta.party.modes = [...set] as MetaT['party']['modes'];
		touch();
	}
	const linkFor = (i: { kind: string; entityId?: string }) =>
		i.kind === 'story' || i.kind === 'world' || i.kind === 'meta' ? base : `${base}/${i.kind}${i.entityId ? `/${encodeURIComponent(i.entityId)}` : ''}`;
</script>

<div class="grid">
	<section id="problems" class="col">
		<Panel title={data.issues.length ? `Problems (${data.issues.length})` : 'Problems'}>
			{#if data.issues.length}
				<ul class="problems">
					{#each data.issues as i, n (n)}
						<li>
							<a href={linkFor(i)}><b>{KIND_LABELS[i.kind as keyof typeof KIND_LABELS] ?? (i.kind === 'story' ? 'Story' : 'World')}{i.entityId ? `: ${i.entityId}` : ''}</b></a>
							<span>{i.message}</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="good">Everything checks out. Playtest it, then publish.</p>
			{/if}
		</Panel>

		<Panel title="Publish">
			<form method="POST" action="?/publish" class="stack" use:enhance>
				<label class="field"><span>What changed</span><input name="changelog" maxlength="500" placeholder="First release" /></label>
				<fieldset class="vis">
					<label><input type="radio" name="visibility" value="unlisted" checked /> <b>Unlisted</b> <span class="dim">Anyone with the link can play.</span></label>
					<label><input type="radio" name="visibility" value="public" /> <b>Public</b> <span class="dim">Listed in the campaign gallery.</span></label>
				</fieldset>
				{#if form?.publishError}<p class="err" role="alert">{form.publishError}</p>{/if}
				{#if form?.published}<p class="good" role="status">Published version {form.published}.</p>{/if}
				<button class="btn" disabled={data.issues.length > 0}>Publish a new version</button>
				{#if data.campaign.latestVersionId}
					<p class="dim small">Share link: <code>/campaigns/{data.campaign.slug}</code>. Players keep the version they started; a new version never breaks their saves.</p>
				{/if}
			</form>
			{#if data.versions.length}
				<h3>Versions</h3>
				<ul class="versions">
					{#each data.versions as v (v.id)}<li>v{v.number} <span class="dim">{new Date(v.publishedAt).toLocaleDateString()}</span> {v.changelog}</li>{/each}
				</ul>
			{/if}
		</Panel>
	</section>

	<section class="col">
		<Panel title="Campaign">
			{#if meta}
				<div class="stack">
					<label class="field"><span>Name</span><input bind:value={meta.title} oninput={touch} maxlength="80" /></label>
					<label class="field"><span>Short description</span><textarea bind:value={meta.blurb} oninput={touch} maxlength="500" rows="3"></textarea></label>
					<label class="field"
						><span>Start on map</span>
						<select bind:value={meta.start.map} onchange={touch}>
							{#each data.maps as m (m.id)}<option value={m.id}>{m.title} ({m.id})</option>{/each}
						</select></label
					>
					<label class="field"
						><span>Start at</span>
						<select bind:value={meta.start.spawn} onchange={touch}>
							<option value={undefined}>The map's first spawn</option>
							{#each spawns as s (s)}<option value={s}>{s}</option>{/each}
						</select></label
					>
					<fieldset class="vis">
						<legend>Party choices for players</legend>
						<label><input type="checkbox" checked={meta.party.modes.includes('custom')} onchange={(e) => toggleMode('custom', e.currentTarget.checked)} /> Their own heroes</label>
						<label><input type="checkbox" checked={meta.party.modes.includes('haterades')} onchange={(e) => toggleMode('haterades', e.currentTarget.checked)} /> The premade Haterades</label>
					</fieldset>
					<SaveBar {dirty} {busy} {message} {issues} onSave={save} />
				</div>
			{/if}
		</Panel>
		<Panel title="Danger zone">
			<form method="POST" action="?/delete" use:enhance={({ cancel }) => { if (!confirm('Delete this campaign? Players who started it keep their runs.')) cancel(); }}>
				<button class="btn danger">Delete campaign</button>
			</form>
		</Panel>
	</section>
</div>

<style>
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(360px, 1fr));
		gap: var(--sp-4);
		align-items: start;
	}
	.col {
		display: flex;
		flex-direction: column;
		gap: var(--sp-4);
	}
	.problems {
		list-style: none;
		margin: 0;
		padding: 0;
		max-height: 360px;
		overflow-y: auto;
	}
	.problems li {
		display: flex;
		flex-direction: column;
		padding: var(--sp-2) 0;
		border-bottom: 1px solid var(--panel-2);
		font-size: var(--fs-sm);
	}
	.good {
		color: var(--good);
	}
	.err {
		color: var(--bad);
	}
	.field {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-weight: 600;
		font-size: var(--fs-sm);
	}
	.field input,
	.field select,
	.field textarea {
		min-height: 44px;
		padding: var(--sp-2) var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		font-weight: 400;
		background: #fff;
	}
	.vis {
		border: 0;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	legend {
		font-weight: 600;
		font-size: var(--fs-sm);
		margin-bottom: 4px;
	}
	.btn {
		min-height: var(--target);
		padding: 0 var(--sp-4);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: var(--panel-2);
		font-weight: 700;
		cursor: pointer;
	}
	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.btn.danger {
		border-color: var(--bad);
		color: var(--bad);
	}
	.small {
		font-size: var(--fs-xs);
	}
	.versions {
		margin: 0;
		padding-left: 1.2em;
		font-size: var(--fs-sm);
	}
</style>
