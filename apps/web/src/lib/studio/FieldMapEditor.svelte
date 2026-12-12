<!-- A field map: paint the tiles; spawns, people, objects, exits and battle squares are markers you can drag. -->
<script lang="ts">
	import TileGrid, { type Marker } from './TileGrid.svelte';
	import { FIELD_SWATCHES } from './terrain';

	type XY = { id: string; x: number; y: number };
	interface FieldMapT {
		tiles: string[];
		spawns: XY[];
		npcs: Array<XY & { npc: string }>;
		objects: Array<XY & { name: string; kind: string }>;
		exits: Array<XY & { to: string }>;
		triggers: Array<XY & { battle: string }>;
	}
	let { value = $bindable(), onChange }: { value: FieldMapT; onChange: () => void } = $props();
	const LISTS = [
		['spawns', '#2f6fd6', 'Spawn'],
		['npcs', '#2c8a1c', 'Person'],
		['objects', '#a26f00', 'Object'],
		['exits', '#7a3fd6', 'Exit'],
		['triggers', '#c0362a', 'Battle']
	] as const;
	const markers = $derived<Marker[]>(
		LISTS.flatMap(([k, color, word]) =>
			((value[k] ?? []) as XY[]).map((m) => ({ id: m.id, x: m.x, y: m.y, color, kind: k, label: `${word}: ${(m as { name?: string; npc?: string }).name ?? (m as { npc?: string }).npc ?? m.id}` }))
		)
	);
	function move(m: Marker, x: number, y: number) {
		const list = value[m.kind as keyof FieldMapT] as XY[];
		const it = list.find((i) => i.id === m.id);
		if (it && (it.x !== x || it.y !== y)) {
			it.x = x;
			it.y = y;
			onChange();
		}
	}
</script>

<p class="dim legend">
	{#each LISTS as [k, color, word] (k)}<span><i style:background={color}></i>{word}</span>{/each}
	<span>Drag a marker to move it. Add or rename them in the JSON tab.</span>
</p>
<TileGrid bind:rows={value.tiles} swatches={FIELD_SWATCHES} {markers} {onChange} onMarkerMove={move} />

<style>
	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: var(--sp-3);
		font-size: var(--fs-xs);
		margin-bottom: var(--sp-2);
	}
	.legend i {
		display: inline-block;
		width: 10px;
		height: 10px;
		border-radius: 50%;
		margin-right: 4px;
	}
</style>
