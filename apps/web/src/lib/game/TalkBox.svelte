<!--
	The talk box at the bottom (thumb zone): speaker chip, text that types on (tap to finish or go on), then numbered
	answers. A story choice shows "What could this lead to?" so the player can see the stakes before choosing
	(cognitive bias: no hidden consequences). Keys: Enter/Space go on, 1-9 answer, Esc leaves.
-->
<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import type { NodeView } from '@eldoria/engine/world/dialogue';

	interface Props {
		speaker: string;
		color?: string;
		portrait?: string | null;
		node: NodeView | null;
		instant?: boolean;
		onPick: (index: number) => void;
		onClose: () => void;
	}
	let { speaker, color = '#2f6fd6', portrait = null, node, instant = false, onPick, onClose }: Props = $props();

	let line = $state(0);
	let typed = $state(0);
	let open = $state<number | null>(null);
	let timer: ReturnType<typeof setInterval> | null = null;
	let shownAt = 0;

	const full = $derived(node?.lines[line] ?? '');
	const last = $derived(!node || line >= node.lines.length - 1);
	const typing = $derived(typed < full.length);
	const showOptions = $derived(last && !typing);

	function startLine() {
		if (timer) clearInterval(timer);
		typed = instant ? full.length : 0;
		if (instant) return;
		timer = setInterval(() => {
			typed = Math.min(full.length, typed + 2);
			if (typed >= full.length && timer) clearInterval(timer);
		}, 22);
	}
	$effect(() => {
		void node;
		line = 0;
		open = null;
	});
	$effect(() => {
		void full;
		startLine();
		shownAt = performance.now();
	});

	function advance() {
		if (typing) typed = full.length;
		else if (!last) line += 1;
	}
	function onKey(e: KeyboardEvent) {
		const n = Number(e.key);
		if (showOptions && Number.isInteger(n) && n >= 1 && node?.options[n - 1]) {
			e.preventDefault();
			onPick(node.options[n - 1].index);
		} else if ((e.key === 'Enter' || e.key === ' ') && !showOptions) {
			e.preventDefault();
			advance();
		} else if (e.key === 'Escape') {
			e.preventDefault();
			onClose();
		}
		e.stopPropagation();
	}
	onMount(() => document.addEventListener('keydown', onKey, true));
	onDestroy(() => {
		document.removeEventListener('keydown', onKey, true);
		if (timer) clearInterval(timer);
	});
	const initials = $derived(
		speaker
			.split(/\s+/)
			.slice(0, 2)
			.map((w) => w[0] ?? '')
			.join('')
	);
	const echo = () => performance.now() - shownAt < 250;
</script>

<div class="dlg" role="dialog" aria-label="Talking with {speaker}">
	<div class="panel">
		<button class="box" onclick={advance} aria-label={typing || !last ? 'Next' : undefined}>
			<span class="chip">
				{#if portrait}<img src={portrait} alt="" width="40" height="40" />{:else}<span class="disc" style:background={color}>{initials}</span>{/if}
				<span class="name">{speaker}</span>
			</span>
			<p class="text" aria-live="polite">{full.slice(0, typed)}</p>
			{#if !last && !typing}<span class="more" aria-hidden="true">▼</span>{/if}
		</button>
		{#if showOptions && node}
			<div class="options" role="group" aria-label="Answers">
				{#if node.choiceTitle}<p class="choice-title">{node.choiceTitle}</p>{/if}
				{#each node.options as o, i (o.index)}
					<div class="opt-wrap">
						<div class="opt-row">
							<button class="opt" class:choice={!!o.choice} onclick={() => !echo() && onPick(o.index)}>
								<span class="num" aria-hidden="true">{i + 1}</span>
								<span class="opt-body"
									>{o.text}{#if o.choice?.hint}<span class="hint">{o.choice.hint}</span>{/if}</span
								>
							</button>
							{#if o.choice && (o.choice.shortTerm || o.choice.longTerm)}
								<button class="lead" aria-expanded={open === i} onclick={() => (open = open === i ? null : i)} title="What could this lead to?">
									<span aria-hidden="true">?</span><span class="visually-hidden">What could this lead to?</span>
								</button>
							{/if}
						</div>
						{#if open === i && o.choice}
							<div class="outcome">
								{#if o.choice.shortTerm}<p><b>Right away:</b> {o.choice.shortTerm}</p>{/if}
								{#if o.choice.longTerm}<p><b>Later:</b> {o.choice.longTerm}</p>{/if}
							</div>
						{/if}
					</div>
				{/each}
			</div>
		{/if}
	</div>
</div>

<style>
	.dlg {
		position: absolute;
		inset: auto 0 0 0;
		z-index: 20;
		display: flex;
		justify-content: center;
		padding: var(--sp-3) var(--sp-3) max(var(--sp-3), env(safe-area-inset-bottom));
		pointer-events: none;
	}
	.panel {
		width: min(720px, 100%);
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
		pointer-events: auto;
		animation: rise var(--dur) var(--ease-out);
	}
	@keyframes rise {
		from {
			transform: translateY(16px);
			opacity: 0;
		}
	}
	.box {
		position: relative;
		text-align: left;
		width: 100%;
		min-height: 120px;
		padding: var(--sp-3) var(--sp-4) var(--sp-4);
		background: var(--panel);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-lg);
		box-shadow: var(--elev-2);
		cursor: pointer;
		color: var(--text);
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: var(--sp-2);
		margin-bottom: var(--sp-2);
	}
	.chip img {
		image-rendering: pixelated;
		border-radius: 8px;
		border: 2px solid var(--edge);
	}
	.disc {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		color: #fff;
		font-weight: 700;
		font-size: var(--fs-sm);
	}
	.name {
		font-weight: 700;
		color: var(--title-2);
	}
	.text {
		font-size: var(--fs-lg);
		line-height: 1.5;
		min-height: 3em;
		white-space: pre-line;
	}
	.more {
		position: absolute;
		right: 16px;
		bottom: 10px;
		color: var(--gold);
		animation: bob 0.9s ease-in-out infinite alternate;
	}
	@keyframes bob {
		to {
			transform: translateY(3px);
		}
	}
	.options {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.choice-title {
		font-weight: 700;
		color: var(--gold);
		background: var(--panel);
		padding: 2px var(--sp-3);
		border-radius: var(--radius-sm);
		align-self: flex-start;
	}
	.opt-row {
		display: flex;
		gap: var(--sp-2);
	}
	.opt {
		flex: 1;
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		text-align: left;
		min-height: var(--target);
		padding: var(--sp-2) var(--sp-3);
		background: var(--panel);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		cursor: pointer;
		color: var(--text);
		animation: rise var(--dur) var(--ease-out) both;
	}
	.opt:hover,
	.opt:focus-visible {
		border-color: var(--accent);
		background: #fff;
	}
	.opt.choice {
		border-color: var(--gold);
	}
	.num {
		flex: none;
		width: 26px;
		height: 26px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--panel-2);
		font-weight: 700;
		font-size: var(--fs-sm);
	}
	.opt-body {
		display: flex;
		flex-direction: column;
	}
	.hint {
		font-size: var(--fs-xs);
		color: var(--text-dim);
	}
	.lead {
		width: var(--target);
		border: var(--border) solid var(--gold);
		border-radius: var(--radius);
		background: var(--panel);
		font-weight: 700;
		color: var(--gold);
		cursor: pointer;
	}
	.outcome {
		margin-top: 4px;
		padding: var(--sp-2) var(--sp-3);
		background: var(--highlight);
		border-radius: var(--radius-sm);
		font-size: var(--fs-sm);
	}
</style>
