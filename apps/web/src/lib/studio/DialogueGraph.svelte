<!--
	A dialogue tree as a graph: each node a box (roots marked), each answer that leads on an arrow. Click a node to
	edit its lines and answers beside the graph (uniform connectedness: what leads where is drawn, not remembered).
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { SvelteFlow, Background, Controls, type Node, type Edge } from '@xyflow/svelte';
	import '@xyflow/svelte/dist/style.css';
	import JsonEditor from './JsonEditor.svelte';

	type Opt = { text: string; goto?: string; end?: boolean };
	type DNode = { id: string; root?: boolean; when?: unknown; lines: Array<string | { text: string }>; options?: Opt[]; after?: Record<string, { goto?: string }>; choice?: string };
	let { value = $bindable(), onChange }: { value: { id: string; npc: string; nodes: DNode[] }; onChange: () => void } = $props();
	let selected = $state<string | null>(null);

	function layout(list: DNode[]) {
		const depth = new Map<string, number>();
		const out = (n: DNode) => [...(n.options ?? []).map((o) => o.goto), ...Object.values(n.after ?? {}).map((a) => a.goto)].filter((g): g is string => !!g);
		const queue = list.filter((n) => n.root).map((n) => n.id);
		for (const id of queue) depth.set(id, 0);
		while (queue.length) {
			const id = queue.shift()!;
			const n = list.find((x) => x.id === id);
			for (const g of n ? out(n) : []) if (!depth.has(g)) (depth.set(g, depth.get(id)! + 1), queue.push(g));
		}
		const col = new Map<number, number>();
		const nodes: Node[] = list.map((n) => {
			const d = depth.get(n.id) ?? 0;
			const row = col.get(d) ?? 0;
			col.set(d, row + 1);
			const first = typeof n.lines[0] === 'string' ? n.lines[0] : (n.lines[0]?.text ?? '');
			return {
				id: n.id,
				position: { x: d * 300, y: row * 130 },
				data: { label: `${n.root ? '▶ ' : ''}${n.id}${n.choice ? ' · choice' : ''}\n${first.slice(0, 70)}${first.length > 70 ? '…' : ''}` },
				class: n.root ? 'root' : '',
				width: 240
			};
		});
		const edges: Edge[] = list.flatMap((n) => [
			...(n.options ?? []).flatMap((o, i) => (o.goto ? [{ id: `${n.id}-o${i}`, source: n.id, target: o.goto, label: o.text.slice(0, 24) }] : [])),
			...Object.entries(n.after ?? {}).flatMap(([k, a]) => (a.goto ? [{ id: `${n.id}-a${k}`, source: n.id, target: a.goto, label: k, animated: true }] : []))
		]);
		return { nodes, edges };
	}
	const first = untrack(() => layout(value.nodes));
	let nodes = $state.raw<Node[]>(first.nodes);
	let edges = $state.raw<Edge[]>(first.edges);
	function relayout() {
		const g = layout(value.nodes);
		nodes = g.nodes;
		edges = g.edges;
	}
	const sel = $derived(value.nodes.find((n) => n.id === selected));
	let selValue = $state<DNode | null>(null);
	$effect(() => {
		selValue = sel ? structuredClone($state.snapshot(sel) as DNode) : null;
	});
	function applyNode() {
		if (!selValue || !selected) return;
		const i = value.nodes.findIndex((n) => n.id === selected);
		value.nodes[i] = selValue;
		selected = selValue.id;
		onChange();
		relayout();
	}
	function addNode() {
		let n = value.nodes.length + 1;
		while (value.nodes.some((x) => x.id === `node${n}`)) n++;
		value.nodes = [...value.nodes, { id: `node${n}`, lines: ['"..."'], options: [{ text: 'Goodbye.', end: true }] }];
		selected = `node${n}`;
		onChange();
		relayout();
	}
	function removeNode() {
		if (!selected) return;
		value.nodes = value.nodes.filter((n) => n.id !== selected);
		selected = null;
		onChange();
		relayout();
	}
</script>

<div class="wrap">
	<div class="graph">
		<SvelteFlow bind:nodes bind:edges fitView nodesConnectable={false} onnodeclick={({ node }) => (selected = node.id)}>
			<Background />
			<Controls />
		</SvelteFlow>
	</div>
	<aside class="side">
		<div class="row">
			<button onclick={addNode}>Add node</button>
			{#if selected}<button class="danger" onclick={removeNode}>Remove node</button>{/if}
		</div>
		{#if selValue}
			<h3>Node {selected}</h3>
			<p class="dim small">Lines, answers (text, goto, end, effects, when) and conditions. Apply to update the graph; Save keeps it.</p>
			<JsonEditor bind:value={selValue} />
			<button class="apply" onclick={applyNode}>Apply to the tree</button>
		{:else}
			<p class="dim">Click a node to edit it. ▶ marks a root: where a talk can start (the first root whose condition holds).</p>
		{/if}
	</aside>
</div>

<style>
	.wrap {
		display: grid;
		grid-template-columns: 1fr 380px;
		gap: var(--sp-3);
		height: 70vh;
	}
	.graph {
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: #fff;
		overflow: hidden;
	}
	.graph :global(.svelte-flow__node) {
		white-space: pre-line;
		font-size: 12px;
		text-align: left;
		border: 2px solid var(--edge);
		border-radius: 8px;
	}
	.graph :global(.svelte-flow__node.root) {
		border-color: var(--gold);
		background: var(--highlight);
	}
	.side {
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.side :global(textarea) {
		min-height: 300px;
	}
	button {
		min-height: 40px;
		padding: 0 var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		background: var(--panel-2);
		font-weight: 600;
		cursor: pointer;
	}
	.apply {
		background: var(--accent);
		border-color: var(--accent-strong);
		color: #fff;
	}
	.danger {
		border-color: var(--bad);
		color: var(--bad);
	}
	.small {
		font-size: var(--fs-xs);
	}
</style>
