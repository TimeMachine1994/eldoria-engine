<!--
	The art library: everything this campaign brings, with a preview, and one upload form whose fields change with
	what the art is for. Each card says how to use the art, so nothing has to be remembered.
-->
<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { deleteEntity } from '#lib/studio/api.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let kind = $state<'sprite' | 'portrait' | 'painting'>('sprite');
	let id = $state('');
	let frameW = $state(48);
	let frameH = $state(64);
	let figure = $state('');
	let mapKind = $state<'battle' | 'field'>('battle');
	let map = $state('');
	let file = $state<File | null>(null);
	let preview = $state<{ url: string; w: number; h: number } | null>(null);
	let busy = $state(false);
	let message = $state('');

	async function pick(e: Event) {
		file = (e.currentTarget as HTMLInputElement).files?.[0] ?? null;
		if (!file) return (preview = null);
		const bmp = await createImageBitmap(file);
		preview = { url: URL.createObjectURL(file), w: bmp.width, h: bmp.height };
		if (!id) id = file.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9_.-]+/g, '-');
		if (kind === 'sprite') frameH = bmp.height;
	}
	async function upload(e: SubmitEvent) {
		e.preventDefault();
		if (!file) return;
		busy = true;
		message = '';
		const fd = new FormData();
		fd.set('file', file);
		fd.set('kind', kind);
		fd.set('id', id);
		fd.set('frameW', String(frameW));
		fd.set('frameH', String(frameH));
		fd.set('figure', figure || id);
		fd.set('mapKind', mapKind);
		fd.set('map', map);
		const res = await fetch(`/api/studio/${data.campaign.id}/assets`, { method: 'POST', body: fd });
		const body = await res.json().catch(() => ({ message: `Upload failed (${res.status}).` }));
		busy = false;
		if (!res.ok) return (message = body.message ?? 'Upload failed.');
		message = `Added ${body.id}.`;
		file = null;
		preview = null;
		id = '';
		await Promise.all([invalidate('studio:assets'), invalidate('studio:draft')]);
	}
	async function remove(assetId: string) {
		if (!confirm(`Remove ${assetId} from this campaign?`)) return;
		await deleteEntity(data.campaign.id, 'assets', assetId);
		await invalidate('studio:assets');
	}
	const HOW: Record<string, (a: { id: string; meta: Record<string, unknown> }) => string> = {
		sprite: (a) => `Set a person's look.sprite to "${a.id}" (Cast), or a creature's art.`,
		portrait: (a) => `The face for figure "${a.meta.figure}" in talks and menus.`,
		painting: (a) => `Painted over the ${a.meta.mapKind} map "${a.meta.map}".`
	};
	const mb = (n: number) => (n / 1024 / 1024).toFixed(1);
</script>

<h1>Assets</h1>
<p class="dim">{mb(data.used)} MB of {mb(data.max)} MB used.</p>

<div class="grid">
	<form class="upload" onsubmit={upload}>
		<h2>Add art</h2>
		<div class="seg" role="radiogroup" aria-label="What is it for">
			{#each [['sprite', 'Figure'], ['portrait', 'Portrait'], ['painting', 'Painted map']] as [k, label] (k)}
				<button type="button" role="radio" aria-checked={kind === k} class:on={kind === k} onclick={() => (kind = k as typeof kind)}>{label}</button>
			{/each}
		</div>
		<p class="dim small">
			{#if kind === 'sprite'}A row of frames facing down, up, left, right (only down is needed). Transparent background, feet at the bottom.
			{:else if kind === 'portrait'}A square face, any size.
			{:else}One painting over a whole map, the same shape as the map. The map's squares stay the rules.{/if}
		</p>
		<label class="f"><span>Image (PNG or WebP, up to 5 MB)</span><input type="file" accept="image/png,image/webp" onchange={pick} required /></label>
		{#if preview}<img class="pv" src={preview.url} alt="Preview" /><p class="dim small">{preview.w} × {preview.h} px</p>{/if}
		<label class="f"><span>Id</span><input bind:value={id} required pattern="[A-Za-z0-9][A-Za-z0-9_.\-]*" /></label>
		{#if kind === 'sprite'}
			<div class="two">
				<label class="f"><span>Frame width</span><input type="number" min="8" bind:value={frameW} /></label>
				<label class="f"><span>Frame height</span><input type="number" min="8" bind:value={frameH} /></label>
			</div>
		{:else if kind === 'portrait'}
			<label class="f"><span>For figure</span><input bind:value={figure} placeholder={id} /></label>
		{:else}
			<div class="two">
				<label class="f"
					><span>Map type</span><select bind:value={mapKind}><option value="battle">Battle</option><option value="field">Field</option></select></label
				>
				<label class="f"
					><span>Map</span>
					<select bind:value={map} required>
						<option value="">Pick</option>
						{#each mapKind === 'battle' ? data.battleMaps : data.fieldMaps as m (m)}<option value={m}>{m}</option>{/each}
					</select></label
				>
			</div>
		{/if}
		<button class="primary" disabled={busy || !file}>{busy ? 'Uploading…' : 'Upload'}</button>
		{#if message}<p role="status">{message}</p>{/if}
	</form>

	<section>
		{#if data.assets.length}
			<ul class="cards">
				{#each data.assets as a (a.id)}
					<li class="card">
						<div class="thumb"><img src={a.url} alt="" loading="lazy" /></div>
						<p><b>{a.id}</b> <span class="dim small">{a.kind} · {a.width}×{a.height}</span></p>
						<p class="dim small">{HOW[a.kind]?.(a) ?? ''}</p>
						<button class="link" onclick={() => remove(a.id)}>Remove</button>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="dim">No art yet. Campaigns use the Eldoria pack until you add your own.</p>
		{/if}
	</section>
</div>

<style>
	.grid {
		display: grid;
		grid-template-columns: 340px 1fr;
		gap: var(--sp-4);
		align-items: start;
	}
	.upload {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		padding: var(--sp-4);
		background: var(--panel);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-lg);
	}
	.seg {
		display: flex;
		gap: 4px;
	}
	.seg button {
		flex: 1;
		min-height: 40px;
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		background: var(--panel-2);
		cursor: pointer;
		font-weight: 600;
	}
	.seg .on {
		border-color: var(--accent);
		background: #fff;
		box-shadow: 0 0 0 2px var(--accent) inset;
	}
	.f {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-size: var(--fs-sm);
		font-weight: 600;
	}
	.f input,
	.f select {
		min-height: 40px;
		padding: 0 var(--sp-2);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		background: #fff;
		font-weight: 400;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--sp-2);
	}
	.pv {
		max-width: 100%;
		max-height: 160px;
		image-rendering: pixelated;
		background: repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0 / 16px 16px;
		border-radius: var(--radius-sm);
	}
	.primary {
		min-height: var(--target);
		border: var(--border) solid var(--accent-strong);
		border-radius: var(--radius);
		background: var(--accent);
		color: #fff;
		font-weight: 700;
		cursor: pointer;
	}
	.primary:disabled {
		opacity: 0.5;
	}
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: var(--sp-3);
	}
	.card {
		padding: var(--sp-3);
		background: var(--panel);
		border: 1px solid var(--panel-2);
		border-radius: var(--radius);
	}
	.thumb {
		height: 120px;
		display: grid;
		place-items: center;
		background: repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0 / 16px 16px;
		border-radius: var(--radius-sm);
		overflow: hidden;
	}
	.thumb img {
		max-width: 100%;
		max-height: 100%;
		image-rendering: pixelated;
	}
	.small {
		font-size: var(--fs-xs);
	}
	.link {
		background: none;
		border: 0;
		color: var(--bad);
		cursor: pointer;
		min-height: 32px;
		padding: 0;
	}
</style>
