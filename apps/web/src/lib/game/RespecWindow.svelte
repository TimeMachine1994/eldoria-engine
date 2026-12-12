<!--
	The shrine: rebuild a hero as another class. Name, level, XP and gear stay; scores, skills and feats are rebuilt
	to suit the new class. The price and the result show before anything changes, and the first rebuild is free.
-->
<script lang="ts">
	import { derive, labelOf, suggestedBase } from '@eldoria/engine/rpg/character';
	import { CLASSES } from '@eldoria/engine/rpg/srd';
	import { previewRespec, PRICE_RULE, respec, respecCost, toBagLine } from '@eldoria/engine/rpg/respec';
	import type { ClassId } from '@eldoria/engine/rpg/types';
	import type { GameController } from './controller.svelte';
	import Modal from './Modal.svelte';

	let { game: ctl }: { game: GameController } = $props();
	let heroId = $state<string | null>(null);
	let cls = $state<ClassId>('fighter');
	let message = $state('');
	const st = $derived.by(() => {
		void ctl.tick;
		return ctl.session.state;
	});
	const hero = $derived(st.party.members.find((m) => m.id === heroId) ?? null);
	const preview = $derived.by(() => {
		if (!hero) return null;
		try {
			return { ok: true as const, ...previewRespec(hero, { race: hero.race, cls, base: suggestedBase(hero.race, cls), look: hero.look, role: hero.role }) };
		} catch (e) {
			return { ok: false as const, error: (e as Error).message };
		}
	});
	const cost = $derived(hero ? respecCost(hero) : 0);

	function pick(id: string) {
		heroId = id;
		cls = st.party.members.find((m) => m.id === id)!.cls;
		message = '';
	}
	function confirm() {
		if (!hero) return;
		try {
			const after = respec(ctl.session, hero.id, { race: hero.race, cls, base: suggestedBase(hero.race, cls), look: hero.look, role: hero.role });
			message = `${after.name} is now a ${labelOf(after)}.`;
			heroId = null;
			ctl.autosave();
		} catch (e) {
			message = (e as Error).message;
		}
	}
</script>

<Modal title="The Stillwater Font" onClose={() => ctl.close()}>
	<p class="dim small">{PRICE_RULE}</p>
	<p>Party gold: <b class="gold">{ctl.session.gold} gp</b></p>
	{#if !hero}
		<ul class="list">
			{#each st.party.members.filter((m) => !m.premadeId) as m (m.id)}
				<li><button onclick={() => pick(m.id)} disabled={ctl.session.gold < respecCost(m)}><b>{m.name}</b> <span class="dim">{labelOf(m)}</span><span class="tag">{respecCost(m) ? `${respecCost(m)} gp` : 'Free'}</span></button></li>
			{:else}
				<li class="dim">The Haterades keep the builds they came with.</li>
			{/each}
		</ul>
	{:else}
		<label class="f"
			><span>New class for {hero.name}</span>
			<select bind:value={cls}>{#each Object.values(CLASSES) as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label
		>
		{#if preview?.ok}
			{@const s = derive(preview.hero)}
			<p>{labelOf(hero)} becomes <b>{labelOf(preview.hero)}</b>: HP {preview.hero.hp}/{s.hpMax}, AC {s.ac.total}.</p>
			{#if preview.toBag.length}<p class="warn">{toBagLine(preview.toBag)}</p>{/if}
			<p>Cost: <b>{cost ? `${cost} gp` : 'Free'}</b></p>
		{:else if preview}<p class="err">{preview.error}</p>{/if}
	{/if}
	{#if message}<p role="status" class="msg">{message}</p>{/if}
	{#snippet actions()}
		{#if hero}
			<button class="btn" onclick={() => (heroId = null)}>Back</button>
			<button class="btn primary" disabled={!preview?.ok || cls === hero.cls || ctl.session.gold < cost} onclick={confirm}>Rebuild</button>
		{:else}
			<button class="btn primary" onclick={() => ctl.close()}>Done</button>
		{/if}
	{/snippet}
</Modal>

<style>
	.small {
		font-size: var(--fs-xs);
	}
	.gold {
		color: var(--gold);
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.list button {
		width: 100%;
		display: flex;
		gap: var(--sp-2);
		align-items: center;
		min-height: var(--target);
		padding: 0 var(--sp-3);
		border: 0;
		border-bottom: 1px solid var(--panel-2);
		background: none;
		cursor: pointer;
		text-align: left;
	}
	.tag {
		margin-left: auto;
		font-size: var(--fs-xs);
		color: var(--gold);
		font-weight: 700;
	}
	.f {
		display: flex;
		flex-direction: column;
		gap: 4px;
		font-weight: 600;
		font-size: var(--fs-sm);
	}
	.f select {
		min-height: var(--target);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		padding: 0 var(--sp-2);
	}
	.warn {
		color: var(--warn);
	}
	.err {
		color: var(--bad);
	}
	.msg {
		padding: var(--sp-2);
		background: var(--highlight);
		border-radius: var(--radius-sm);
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
	.btn.primary {
		background: var(--accent);
		border-color: var(--accent-strong);
		color: #fff;
	}
	.btn:disabled {
		opacity: 0.5;
	}
</style>
