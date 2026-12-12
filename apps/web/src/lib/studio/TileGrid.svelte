<!--
	A tile painter. Pick a terrain, then click or drag to paint (Brush) or flood an area (Fill); Pick copies the
	terrain under the pointer. Markers (spawns, people, foes) sit on top and can be dragged to a new square.
	Keyboard: 1-9 pick a terrain, B brush, F fill, I pick, Ctrl/Cmd+Z undo.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import type { Swatch } from './terrain';

	export interface Marker {
		id: string;
		x: number;
		y: number;
		label: string;
		color: string;
		kind?: string;
	}
	interface Props {
		rows: string[];
		swatches: Swatch[];
		markers?: Marker[];
		onChange?: () => void;
		onMarkerMove?: (m: Marker, x: number, y: number) => void;
		onCellClick?: (x: number, y: number) => boolean | void;
		size?: number;
	}
	let { rows = $bindable(), swatches, markers = [], onChange, onMarkerMove, onCellClick, size = 28 }: Props = $props();

	let brush = $state(untrack(() => swatches[0]?.ch ?? '.'));
	let tool = $state<'brush' | 'fill' | 'pick'>('brush');
	let painting = false;
	let dragging: Marker | null = null;
	let history = $state<string[][]>([]);
	const W = $derived(rows[0]?.length ?? 0);
	const H = $derived(rows.length);
	const byCh = $derived(new Map(swatches.map((s) => [s.ch, s])));

	function set(x: number, y: number, ch: string) {
		if (rows[y]?.[x] === undefined || rows[y][x] === ch) return;
		rows[y] = rows[y].slice(0, x) + ch + rows[y].slice(x + 1);
		onChange?.();
	}
	function fill(x: number, y: number) {
		const from = rows[y][x];
		if (from === brush) return;
		const grid = rows.map((r) => r.split(''));
		const stack = [[x, y]];
		while (stack.length) {
			const [cx, cy] = stack.pop()!;
			if (grid[cy]?.[cx] !== from) continue;
			grid[cy][cx] = brush;
			stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
		}
		rows = grid.map((r) => r.join(''));
		onChange?.();
	}
	function down(x: number, y: number) {
		if (onCellClick?.(x, y)) return;
		history = [...history.slice(-49), [...rows]];
		if (tool === 'pick') {
			brush = rows[y][x];
			tool = 'brush';
		} else if (tool === 'fill') fill(x, y);
		else {
			painting = true;
			set(x, y, brush);
		}
	}
	function enter(x: number, y: number) {
		if (dragging) {
			onMarkerMove?.(dragging, x, y);
			return;
		}
		if (painting && tool === 'brush') set(x, y, brush);
	}
	function undo() {
		const last = history.pop();
		if (last) {
			rows = last;
			onChange?.();
		}
	}
	function resize(dw: number, dh: number) {
		history = [...history.slice(-49), [...rows]];
		const fillCh = swatches[0].ch;
		let r = rows.map((row) => (dw > 0 ? row + fillCh.repeat(dw) : row.slice(0, Math.max(1, row.length + dw))));
		if (dh > 0) r = [...r, ...Array.from({ length: dh }, () => fillCh.repeat(r[0].length))];
		else if (dh < 0) r = r.slice(0, Math.max(1, r.length + dh));
		rows = r;
		onChange?.();
	}
	function onKey(e: KeyboardEvent) {
		const t = e.target as HTMLElement;
		if (t.matches('input, textarea, select')) return;
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
			e.preventDefault();
			undo();
		} else if (/^[1-9]$/.test(e.key) && swatches[Number(e.key) - 1]) brush = swatches[Number(e.key) - 1].ch;
		else if (e.key === 'b') tool = 'brush';
		else if (e.key === 'f') tool = 'fill';
		else if (e.key === 'i') tool = 'pick';
	}
</script>

<svelte:window onkeydown={onKey} onpointerup={() => ((painting = false), (dragging = null))} />

<div class="painter">
	<div class="tools" role="toolbar" aria-label="Map tools">
		<div class="seg" role="radiogroup" aria-label="Tool">
			{#each [['brush', 'Brush (B)'], ['fill', 'Fill (F)'], ['pick', 'Pick (I)']] as [t, label] (t)}
				<button role="radio" aria-checked={tool === t} class:on={tool === t} onclick={() => (tool = t as typeof tool)}>{label}</button>
			{/each}
		</div>
		<button onclick={undo} disabled={!history.length} aria-keyshortcuts="Control+Z">Undo</button>
		<span class="size">{W} × {H}</span>
		<div class="seg" aria-label="Resize">
			<button onclick={() => resize(-1, 0)} aria-label="Narrower">−W</button><button onclick={() => resize(1, 0)} aria-label="Wider">+W</button>
			<button onclick={() => resize(0, -1)} aria-label="Shorter">−H</button><button onclick={() => resize(0, 1)} aria-label="Taller">+H</button>
		</div>
	</div>
	<div class="palette" role="radiogroup" aria-label="Terrain">
		{#each swatches as s, i (s.ch)}
			<button role="radio" aria-checked={brush === s.ch} class:on={brush === s.ch} onclick={() => ((brush = s.ch), tool === 'pick' && (tool = 'brush'))} title="{s.name} ({i + 1})">
				<span class="chip" class:blocks={s.blocks} style:background={s.color}></span>{s.name}
			</button>
		{/each}
	</div>
	<div class="scroll">
		<div class="grid" style:grid-template-columns="repeat({W}, {size}px)" style:--size="{size}px" role="grid" aria-label="Map, {W} by {H} squares">
			{#each rows as row, y (y)}
				{#each row.split('') as ch, x (x)}
					{@const s = byCh.get(ch)}
					<div
						class="cell"
						class:blocks={s?.blocks}
						class:unknown={!s}
						style:background={s?.color ?? '#f0f'}
						role="gridcell"
						tabindex="-1"
						title="{x},{y} {s?.name ?? `unknown "${ch}"`}"
						onpointerdown={(e) => (e.preventDefault(), down(x, y))}
						onpointerenter={() => enter(x, y)}
					></div>
				{/each}
			{/each}
			{#each markers as m (m.kind + m.id)}
				<button
					class="marker"
					style:left="{m.x * size}px"
					style:top="{m.y * size}px"
					style:--c={m.color}
					title="{m.label} ({m.x},{m.y}). Drag to move."
					onpointerdown={(e) => (e.stopPropagation(), e.preventDefault(), (dragging = m))}>{m.label.slice(0, 2)}</button
				>
			{/each}
		</div>
	</div>
</div>

<style>
	.painter {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.tools,
	.palette {
		display: flex;
		flex-wrap: wrap;
		gap: var(--sp-2);
		align-items: center;
	}
	.tools button,
	.palette button {
		min-height: 36px;
		padding: 0 var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		background: var(--panel-2);
		font-size: var(--fs-sm);
		cursor: pointer;
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.tools button.on,
	.palette button.on {
		border-color: var(--accent);
		background: #fff;
		box-shadow: 0 0 0 2px var(--accent) inset;
	}
	.seg {
		display: inline-flex;
		gap: 2px;
	}
	.size {
		font-size: var(--fs-sm);
		color: var(--text-dim);
		font-variant-numeric: tabular-nums;
	}
	.chip {
		width: 16px;
		height: 16px;
		border-radius: 3px;
		border: 1px solid rgba(0, 0, 0, 0.3);
	}
	.chip.blocks,
	.cell.blocks {
		background-image: repeating-linear-gradient(45deg, rgba(0, 0, 0, 0.18) 0 3px, transparent 3px 7px) !important;
	}
	.scroll {
		overflow: auto;
		max-height: 70vh;
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: #333;
	}
	.grid {
		position: relative;
		display: grid;
		width: max-content;
		user-select: none;
		touch-action: none;
	}
	.cell {
		width: var(--size);
		height: var(--size);
		box-shadow: inset 0 0 0 0.5px rgba(0, 0, 0, 0.18);
		cursor: crosshair;
	}
	.cell.unknown {
		outline: 2px solid #f0f;
	}
	.marker {
		position: absolute;
		width: var(--size);
		height: var(--size);
		border-radius: 50%;
		border: 2px solid #fff;
		background: var(--c);
		color: #fff;
		font-size: 10px;
		font-weight: 700;
		cursor: grab;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
		padding: 0;
	}
</style>
