<!--
	A shop. Buy and Sell tabs; items grouped by kind (chunking); each row shows price and what it does, and a row the
	party cannot afford says so instead of hiding (no surprises). Every buy can be undone right away (forgiving).
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { buy, buyPrice, sell, sellPrice, shopDiscount, undoBuy } from '@eldoria/engine/rpg/shop';
	import { ITEMS, type ItemDef } from '@eldoria/engine/rpg/items';
	import type { GameController } from './controller.svelte';
	import Modal from './Modal.svelte';

	// Keyed per talk, scene or shop: the props are read once.
	const props: { game: GameController; shopId: string } = $props();
	const ctl = untrack(() => props.game);
	const shopId = untrack(() => props.shopId);
	const shop = ctl.campaign.shops.find((s) => s.id === shopId);
	let tab = $state<'buy' | 'sell'>('buy');
	let message = $state('');
	let last = $state<{ id: string; price: number } | null>(null);

	const st = $derived.by(() => {
		void ctl.tick;
		return ctl.session.state;
	});
	const discount = $derived.by(() => {
		void ctl.tick;
		return shopDiscount(ctl.session, shop);
	});
	const KINDS: Array<[ItemDef['kind'], string]> = [
		['weapon', 'Weapons'],
		['armor', 'Armor'],
		['shield', 'Shields'],
		['consumable', 'Potions and scrolls']
	];
	const stock = $derived((shop?.stock ?? []).map((id) => ITEMS[id]).filter(Boolean));
	const bag = $derived(
		Object.entries(st.party.bag)
			.filter(([id, n]) => ITEMS[id] && n > 0)
			.map(([id, n]) => ({ it: ITEMS[id], n }))
	);

	function doBuy(id: string) {
		try {
			const price = buy(ctl.session, id, shop);
			last = { id, price };
			message = `Bought ${ITEMS[id].name} for ${price} gp.`;
		} catch (e) {
			message = (e as Error).message;
		}
	}
	function doUndo() {
		if (!last) return;
		try {
			undoBuy(ctl.session, last.id, last.price);
			message = `Returned ${ITEMS[last.id].name}.`;
		} catch (e) {
			message = (e as Error).message;
		}
		last = null;
	}
	function doSell(id: string) {
		try {
			message = `Sold ${ITEMS[id].name} for ${sell(ctl.session, id)} gp.`;
			last = null;
		} catch (e) {
			message = (e as Error).message;
		}
	}
	const what = (it: ItemDef) =>
		it.kind === 'weapon' ? `${it.dmg} ${it.crit}${it.range ? `, ${it.range} ft.` : ''}` : it.kind === 'armor' || it.kind === 'shield' ? `AC +${it.ac}` : '';
</script>

<Modal title={shop?.name ?? 'Shop'} wide onClose={() => ctl.close()}>
	<div class="top">
		<p>Party gold: <b class="gold">{ctl.session.gold} gp</b>{#if discount}<span class="tag">{Math.round(discount * 100)}% off: {shop?.keeper} likes you</span>{/if}</p>
		<div class="tabs" role="tablist">
			<button role="tab" aria-selected={tab === 'buy'} class:sel={tab === 'buy'} onclick={() => (tab = 'buy')}>Buy</button>
			<button role="tab" aria-selected={tab === 'sell'} class:sel={tab === 'sell'} onclick={() => (tab = 'sell')}>Sell</button>
		</div>
	</div>
	{#if message}
		<p class="msg" role="status">
			{message}
			{#if last}<button class="link" onclick={doUndo}>Undo</button>{/if}
		</p>
	{/if}
	{#if tab === 'buy'}
		{#each KINDS as [kind, label] (kind)}
			{@const rows = stock.filter((i) => i.kind === kind)}
			{#if rows.length}
				<h3>{label}</h3>
				<ul class="items">
					{#each rows as it (it.id)}
						{@const price = buyPrice(it, discount)}
						<li>
							<div class="it">
								<b>{it.name}</b> <span class="dim">{what(it)}</span>
								<p class="dim small">{it.text}</p>
							</div>
							<button class="buy" disabled={ctl.session.gold < price} onclick={() => doBuy(it.id)} aria-label="Buy {it.name} for {price} gp">
								{price} gp
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		{/each}
	{:else if bag.length}
		<ul class="items">
			{#each bag as { it, n } (it.id)}
				<li>
					<div class="it"><b>{it.name}</b> <span class="dim">×{n}</span></div>
					<button class="buy" onclick={() => doSell(it.id)} aria-label="Sell {it.name} for {sellPrice(it)} gp">+{sellPrice(it)} gp</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="dim">The bag is empty. Gear a hero wears must come off first.</p>
	{/if}
</Modal>

<style>
	.top {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: var(--sp-2);
	}
	.gold {
		color: var(--gold);
	}
	.tag {
		margin-left: var(--sp-2);
		font-size: var(--fs-xs);
		padding: 1px 8px;
		border-radius: 999px;
		background: var(--highlight);
	}
	.tabs {
		display: flex;
		gap: 4px;
		background: var(--panel-2);
		padding: 4px;
		border-radius: var(--radius);
	}
	.tabs button {
		min-height: 40px;
		min-width: 80px;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		font-weight: 700;
		cursor: pointer;
	}
	.tabs .sel {
		background: #fff;
		color: var(--accent-strong);
	}
	.msg {
		padding: var(--sp-2) var(--sp-3);
		background: var(--highlight);
		border-radius: var(--radius-sm);
	}
	.link {
		border: 0;
		background: none;
		color: var(--accent);
		font-weight: 700;
		cursor: pointer;
		min-height: 32px;
	}
	.items {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.items li {
		display: flex;
		align-items: center;
		gap: var(--sp-3);
		padding: var(--sp-2) 0;
		border-bottom: 1px solid var(--panel-2);
	}
	.it {
		flex: 1;
		min-width: 0;
	}
	.small {
		font-size: var(--fs-xs);
	}
	.buy {
		min-width: 88px;
		min-height: var(--target);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: var(--panel-2);
		font-weight: 700;
		cursor: pointer;
	}
	.buy:disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}
</style>
