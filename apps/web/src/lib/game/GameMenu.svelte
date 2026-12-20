<!--
	The game menu: three tabs instead of FE-ELDORIA's ten tiles (Hick, chunking). Party first (used most), System
	last (serial position). Settings keep four choices that matter; the rest have good defaults (Occam).
-->
<script lang="ts">
	import { derive } from '@eldoria/engine/rpg/character';
	import { CLASSES, RACES } from '@eldoria/engine/rpg/srd';
	import { mainQuests, questLine, questsByStatus } from '@eldoria/engine/rpg/journal';
	import type { Settings } from '@eldoria/engine/rpg/types';
	import { goto } from '$app/navigation';
	import type { GameController } from './controller.svelte';
	import Modal from './Modal.svelte';
	import { portraitUrl } from './phaser';
	import { applySettings } from './settings';
	import HeroSheet from './HeroSheet.svelte';
	import Encyclopedia from './Encyclopedia.svelte';
	import CampTalks from './CampTalks.svelte';
	import { campPairs, type TalkSet } from '@eldoria/engine/rpg/camp';
	import { canLevelUp } from '@eldoria/engine/rpg/character';
	import { ALL_FEATURES } from '@eldoria/engine/view/disclosure';

	let { game: ctl }: { game: GameController } = $props();
	let tab = $state<'party' | 'journal' | 'system'>('party');
	let savedTo = $state<string | null>(null);
	let heroOpen = $state<string | null>(null);
	let partySub = $state<'heroes' | 'camp'>('heroes');
	let journalSub = $state<'quests' | 'codex' | 'log'>('quests');

	const s = $derived.by(() => {
		void ctl.tick;
		return ctl.session.state;
	});
	const heroes = $derived(s.party.members.map((m) => ({ m, sheet: derive(m) })));
	const main = $derived(mainQuests(ctl.story, s).map((q) => questLine(q, s)));
	const groups = $derived(questsByStatus(ctl.story, s));
	const talksReady = $derived(campPairs(s, ctl.campaign.campTalks as TalkSet[]).filter((p) => p.ready).length);


	function set<K extends keyof Settings>(k: K, v: Settings[K]) {
		ctl.session.update((st) => {
			st.settings[k] = v;
		});
		applySettings(ctl.session.state.settings);
	}
	async function saveTo(slot: 'slot1' | 'slot2' | 'slot3') {
		await ctl.saveNow(slot);
		savedTo = ctl.saveStatus.state === 'saved' ? `Saved to slot ${slot.slice(-1)}.` : (ctl.saveStatus.message ?? 'Not saved.');
	}
	async function quit() {
		await ctl.flush();
		await ctl.saveNow('auto');
		goto('/home');
	}
	const TABS = [
		['party', 'Party'],
		['journal', 'Journal'],
		['system', 'System']
	] as const;
</script>

<Modal title="Menu" wide onClose={() => ctl.close()}>
	<div class="stats" aria-label="Party summary">
		<span><b class="gold">{ctl.session.gold}</b> gp</span>
		<span>{ctl.placeName(s.world.map)}</span>
	</div>
	<div class="tabs" role="tablist">
		{#each TABS as [id, label] (id)}
			<button role="tab" aria-selected={tab === id} class:sel={tab === id} onclick={() => (tab = id)}>{label}</button>
		{/each}
	</div>

	{#if tab === 'party' && heroOpen}
		<div role="tabpanel"><HeroSheet game={ctl} heroId={heroOpen} onBack={() => (heroOpen = null)} /></div>
	{:else if tab === 'party'}
		<div class="sub" role="group" aria-label="Party views">
			<button class:on={partySub === 'heroes'} onclick={() => (partySub = 'heroes')}>Heroes</button>
			<button class:on={partySub === 'camp'} onclick={() => (partySub = 'camp')}>Camp{talksReady ? ` (${talksReady} ready)` : ''}</button>
		</div>
		{#if partySub === 'camp'}<CampTalks game={ctl} />{:else}
		<div role="tabpanel"><ul class="heroes">
			{#each heroes as { m, sheet } (m.id)}
				{@const img = portraitUrl(m.look.sprite ?? m.premadeId)}
				<li class="hero" class:ready={canLevelUp(m)}>
					<button class="open" onclick={() => (heroOpen = m.id)} aria-label="Open {m.name}"></button>
					<div class="por">
						{#if img}<img src={img} alt="" width="56" height="56" />{:else}<span class="disc" style:background={m.look.color}>{m.name[0]}</span>{/if}
					</div>
					<div class="info">
						<p class="name">{m.name}</p>
						<p class="dim">{RACES[m.race].name} {CLASSES[m.cls].name} {m.level}</p>
						<div class="bar"><span style:width="{Math.round((Math.max(0, m.hp) / sheet.hpMax) * 100)}%"></span></div>
						<p class="dim small">HP {Math.max(0, m.hp)}/{sheet.hpMax} · AC {sheet.ac.total} · {m.xp} XP</p>
						{#if canLevelUp(m)}<p class="lvl">Level up ready</p>{/if}
					</div>
				</li>
			{/each}
		</ul></div>
		{/if}
	{:else if tab === 'journal'}
		<div class="sub" role="group" aria-label="Journal views">
			<button class:on={journalSub === 'quests'} onclick={() => (journalSub = 'quests')}>Quests</button>
			<button class:on={journalSub === 'codex'} onclick={() => (journalSub = 'codex')}>Encyclopedia</button>
			<button class:on={journalSub === 'log'} onclick={() => (journalSub = 'log')}>Log</button>
		</div>
		{#if journalSub === 'codex'}<Encyclopedia game={ctl} />
		{:else if journalSub === 'log'}
			<ol class="log">{#each [...s.log].reverse().slice(0, 100) as l, i (i)}<li>{l}</li>{/each}</ol>
		{:else}
		<div class="journal" role="tabpanel">
			{#each main as q (q.id)}
				<section class="quest main">
					<p class="eyebrow">Main story</p>
					<h3>{q.title}</h3>
					{#if q.goal}<p class="goal"><span aria-hidden="true">➤</span> {q.goal}</p>{/if}
				</section>
			{/each}
			{#if groups.active.filter((q) => !q.main).length}
				<h3>Active</h3>
				<ul class="quests">
					{#each groups.active.filter((q) => !q.main) as q (q.id)}
						{@const l = questLine(q, s)}
						<li><b>{l.title}</b>{#if l.goal}<span class="dim"> · {l.goal}</span>{/if}</li>
					{/each}
				</ul>
			{/if}
			{#if groups.available.length}
				<h3>Rumours</h3>
				<ul class="quests">
					{#each groups.available as q (q.id)}<li>{q.title} <span class="dim">· {q.summary}</span></li>{/each}
				</ul>
			{/if}
			{#if groups.done.length}
				<h3>Done</h3>
				<ul class="quests done">
					{#each groups.done as q (q.id)}<li>{q.title}</li>{/each}
				</ul>
			{/if}
		</div>
		{/if}
	{:else}
		<div class="system" role="tabpanel">
			<section>
				<h3>Save</h3>
				<p class="dim small">The game also saves on its own as you play.</p>
				<div class="row">
					{#each ['slot1', 'slot2', 'slot3'] as const as slot (slot)}
						<button class="btn" onclick={() => saveTo(slot)}>Slot {slot.slice(-1)}</button>
					{/each}
				</div>
				{#if savedTo}<p role="status" class="small">{savedTo}</p>{/if}
			</section>
			<section>
				<h3>Settings</h3>
				<label class="opt"
					><span>Difficulty</span>
					<select value={s.settings.difficulty} onchange={(e) => set('difficulty', e.currentTarget.value as Settings['difficulty'])}>
						<option value="story">Story</option><option value="normal">Normal</option><option value="hard">Hard</option>
					</select></label
				>
				<label class="opt"
					><span>Battle speed</span>
					<select value={s.settings.battleSpeed} onchange={(e) => set('battleSpeed', e.currentTarget.value as Settings['battleSpeed'])}>
						<option value="normal">Normal</option><option value="fast">Fast</option><option value="instant">Instant</option>
					</select></label
				>
				<label class="opt"
					><span>Map view</span>
					<select value={s.settings.mapView} onchange={(e) => set('mapView', e.currentTarget.value as Settings['mapView'])} data-testid="set-mapView">
						<option value="iso">Isometric</option><option value="square">Square</option>
					</select></label
				>
				<label class="opt"
					><span>Text size</span>
					<select value={String(s.settings.textScale)} onchange={(e) => set('textScale', Number(e.currentTarget.value))}>
						<option value="1">100%</option><option value="1.25">125%</option><option value="1.5">150%</option>
					</select></label
				>
				<label class="opt check"><input type="checkbox" checked={s.settings.reducedMotion} onchange={(e) => set('reducedMotion', e.currentTarget.checked)} /> Reduce motion</label>
				{#if ctl.learning}
					<label class="opt check"
						><input type="checkbox" checked={ALL_FEATURES.every((f) => ctl.can(f))} disabled={ALL_FEATURES.every((f) => ctl.can(f))} onchange={() => ctl.showAllControls()} /> Show all battle controls</label
					>
				{/if}
				<label class="opt check"><input type="checkbox" checked={s.settings.highContrast} onchange={(e) => set('highContrast', e.currentTarget.checked)} /> High contrast</label>
			</section>
			<section>
				<button class="btn danger" onclick={quit}>Save and quit to home</button>
			</section>
		</div>
	{/if}
</Modal>

<style>
	.stats {
		display: flex;
		justify-content: space-between;
		font-size: var(--fs-sm);
	}
	.gold {
		color: var(--gold);
	}
	.tabs {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 4px;
		padding: 4px;
		background: var(--panel-2);
		border-radius: var(--radius);
	}
	.tabs button {
		min-height: 44px;
		border: 0;
		border-radius: var(--radius-sm);
		background: transparent;
		font-weight: 700;
		cursor: pointer;
	}
	.sub {
		display: flex;
		gap: 4px;
	}
	.sub button {
		min-height: 36px;
		padding: 0 var(--sp-3);
		border: var(--border) solid var(--edge);
		border-radius: 999px;
		background: var(--panel-2);
		cursor: pointer;
		font-size: var(--fs-sm);
	}
	.sub .on {
		background: var(--accent);
		border-color: var(--accent-strong);
		color: #fff;
	}
	.log {
		margin: 0;
		padding-left: 1.2em;
		max-height: 50vh;
		overflow-y: auto;
		font-size: var(--fs-sm);
	}
	.tabs .sel {
		background: #fff;
		box-shadow: var(--elev-1);
		color: var(--accent-strong);
	}
	.heroes {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: var(--sp-2);
	}
	.hero.ready {
		border-color: var(--gold);
		box-shadow: 0 0 0 2px var(--gold-bright);
	}
	.lvl {
		color: var(--gold);
		font-weight: 700;
		font-size: var(--fs-xs);
	}
	.open {
		position: absolute;
		inset: 0;
		background: transparent;
		border: 0;
		cursor: pointer;
		border-radius: var(--radius);
	}
	.open:focus-visible {
		outline: 3px solid var(--accent);
	}
	.hero {
		position: relative;
		display: flex;
		gap: var(--sp-3);
		padding: var(--sp-2);
		border: 1px solid var(--panel-2);
		border-radius: var(--radius);
		background: #fff;
	}
	.por img {
		image-rendering: pixelated;
		border: 2px solid var(--good);
		border-radius: 8px;
	}
	.disc {
		width: 56px;
		height: 56px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		color: #fff;
		font-weight: 700;
	}
	.info {
		flex: 1;
		min-width: 0;
	}
	.name {
		font-weight: 700;
	}
	.small {
		font-size: var(--fs-xs);
	}
	.bar {
		height: 8px;
		background: #1c2342;
		border-radius: 999px;
		padding: 1px;
		margin: 4px 0;
	}
	.bar span {
		display: block;
		height: 100%;
		background: #63d471;
		border-radius: 999px;
	}
	.eyebrow {
		color: var(--gold);
		font-size: var(--fs-xs);
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.1em;
	}
	.quest.main {
		padding: var(--sp-3);
		border: 2px solid var(--gold);
		border-radius: var(--radius);
		background: #fff;
	}
	.goal {
		margin-top: 4px;
		font-weight: 600;
	}
	.journal,
	.system {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.quests {
		margin: 0;
		padding-left: 1.2em;
	}
	.quests.done {
		color: var(--text-dim);
	}
	.btn {
		min-height: var(--target);
		padding: 0 var(--sp-4);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: var(--panel-2);
		font-weight: 600;
		cursor: pointer;
	}
	.btn.danger {
		border-color: var(--bad);
		color: var(--bad);
	}
	.opt {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--sp-3);
		min-height: var(--target);
		border-bottom: 1px solid var(--panel-2);
	}
	.opt select {
		min-height: 40px;
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		padding: 0 var(--sp-2);
	}
	.opt.check {
		justify-content: flex-start;
	}
	.opt.check input {
		width: 22px;
		height: 22px;
	}
</style>
