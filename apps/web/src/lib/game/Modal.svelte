<!-- A window over the game: dims what is behind (common region), traps focus, Esc closes. -->
<script lang="ts">
	import { onMount, type Snippet } from 'svelte';

	interface Props {
		title: string;
		wide?: boolean;
		onClose?: () => void;
		children: Snippet;
		actions?: Snippet;
	}
	let { title, wide = false, onClose, children, actions }: Props = $props();
	let win: HTMLElement;

	onMount(() => {
		const prev = document.activeElement as HTMLElement | null;
		(win.querySelector('[data-autofocus], button, [href], input') as HTMLElement | null)?.focus({ preventScroll: true });
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape' && onClose) {
				e.preventDefault();
				e.stopPropagation();
				onClose();
			}
			if (e.key === 'Tab') {
				const items = [...win.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input, select, textarea')];
				if (!items.length) return;
				const first = items[0];
				const last = items[items.length - 1];
				if (e.shiftKey && document.activeElement === first) {
					e.preventDefault();
					last.focus();
				} else if (!e.shiftKey && document.activeElement === last) {
					e.preventDefault();
					first.focus();
				}
			}
		};
		document.addEventListener('keydown', onKey, true);
		return () => {
			document.removeEventListener('keydown', onKey, true);
			prev?.focus?.({ preventScroll: true });
		};
	});
</script>

<div class="scrim" role="presentation" onclick={(e) => e.target === e.currentTarget && onClose?.()}>
	<div class="win" class:wide role="dialog" aria-modal="true" aria-label={title} bind:this={win}>
		<header class="title-bar">
			<h2>{title}</h2>
			{#if onClose}<button class="x" onclick={onClose} aria-label="Close">✕</button>{/if}
		</header>
		<div class="body">{@render children()}</div>
		{#if actions}<footer class="actions">{@render actions()}</footer>{/if}
	</div>
</div>

<style>
	.scrim {
		position: absolute;
		inset: 0;
		z-index: 30;
		display: grid;
		place-items: center;
		padding: var(--sp-3);
		background: var(--scrim);
		animation: fade var(--dur-fast) ease-out;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	.win {
		width: min(560px, 100%);
		max-height: 100%;
		display: flex;
		flex-direction: column;
		background: var(--panel);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-lg);
		box-shadow: var(--elev-2);
		overflow: hidden;
		animation: pop var(--dur) var(--ease-spring);
	}
	.win.wide {
		width: min(920px, 100%);
	}
	@keyframes pop {
		from {
			transform: scale(0.94);
			opacity: 0;
		}
	}
	.title-bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: var(--sp-2) var(--sp-3);
		background: linear-gradient(var(--title-1), var(--title-2));
		border-bottom: var(--border) solid var(--edge);
	}
	h2 {
		color: #fff;
		text-shadow: 0 1px 0 #1d3f86;
	}
	.x {
		min-width: 44px;
		min-height: 44px;
		border: 0;
		background: transparent;
		color: #fff;
		font-size: 1.1rem;
		cursor: pointer;
	}
	.body {
		padding: var(--sp-4);
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.actions {
		display: flex;
		justify-content: flex-end;
		gap: var(--sp-2);
		padding: var(--sp-3) var(--sp-4);
		border-top: 1px solid var(--panel-2);
	}
</style>
