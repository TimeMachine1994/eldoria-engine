<!--
	One hero: the numbers that matter, XP toward the next level (goal gradient), Level up when ready, gear in four
	slots with what each change does before you commit (no surprises), and a potion when hurt.
-->
<script lang="ts">
	import { canLevelUp, derive, featsAtLevel, featProblem, allFeats, levelUp, xpForLevel, autoFeatPicks, labelOf } from '@eldoria/engine/rpg/character';
	import { FEATS } from '@eldoria/engine/rpg/srd';
	import { ABILITIES, type Ability, type Character, type Equipment } from '@eldoria/engine/rpg/types';
	import { ITEMS } from '@eldoria/engine/rpg/items';
	import { drinkPotion, equip, equipChanges, equipProblem, formatChange, slotFor, unequip } from '@eldoria/engine/rpg/shop';
	import type { GameController } from './controller.svelte';
	import { portraitUrl } from './phaser';

	let { game: ctl, heroId, onBack }: { game: GameController; heroId: string; onBack: () => void } = $props();
	const hero = $derived.by(() => {
		void ctl.tick;
		return ctl.session.state.party.members.find((m) => m.id === heroId)!;
	});
	const sheet = $derived(derive(hero));
	const nextXp = $derived(xpForLevel(hero.level + 1));
	const prevXp = $derived(xpForLevel(hero.level));
	const ready = $derived(canLevelUp(hero));
	let message = $state('');
	let leveling = $state(false);
	let ability = $state<Ability | null>(null);
	let feats = $state<string[]>([]);
	const SLOTS: Array<[keyof Equipment, string]> = [
		['weapon', 'Melee weapon'],
		['ranged', 'Ranged weapon'],
		['armor', 'Armor'],
		['shield', 'Shield']
	];
	const bag = $derived.by(() => {
		void ctl.tick;
		return Object.entries(ctl.session.state.party.bag).filter(([id, n]) => ITEMS[id] && n > 0);
	});

	// Level up
	const gain = $derived(featsAtLevel(hero, hero.level + 1));
	const needsAbility = $derived((hero.level + 1) % 4 === 0);
	const nextShell = $derived({ ...hero, level: hero.level + 1, base: ability ? { ...hero.base, [ability]: hero.base[ability] + 1 } : hero.base });
	const featOptions = $derived(
		gain > 0
			? FEATS.filter((f) => !f.perWeapon && !featProblem(nextShell, f.name, [...allFeats(hero), ...feats.filter((x) => x !== f.name)]) && !allFeats(hero).includes(f.name))
			: []
	);
	function startLevel() {
		leveling = true;
		ability = null;
		feats = gain > 0 ? autoFeatPicks({ ...nextShell }, [...hero.feats], hero.feats.length + gain).slice(hero.feats.length) : [];
	}
	function toggleFeat(name: string) {
		feats = feats.includes(name) ? feats.filter((f) => f !== name) : feats.length < gain ? [...feats, name] : [...feats.slice(1), name];
	}
	function confirmLevel() {
		try {
			const next = levelUp(hero, { ability: ability ?? undefined, feats: feats.length ? feats : undefined });
			const gained = derive(next).hpMax - sheet.hpMax;
			ctl.session.update((s) => {
				const i = s.party.members.findIndex((m) => m.id === heroId);
				s.party.members[i] = next;
				ctl.session.logLine(`${next.name} reaches level ${next.level}.`);
			});
			message = `${next.name.split(' ')[0]} is level ${next.level}: +${gained} max HP${feats.length ? `, ${feats.join(', ')}` : ''}.`;
			leveling = false;
			ctl.autosave();
		} catch (e) {
			message = (e as Error).message;
		}
	}
	function doEquip(itemId: string) {
		try {
			message = equip(ctl.session, heroId, itemId);
			ctl.autosave();
		} catch (e) {
			message = (e as Error).message;
		}
	}
	function doUnequip(slot: keyof Equipment) {
		unequip(ctl.session, heroId, slot);
		ctl.autosave();
	}
	function potion() {
		try {
			message = `+${drinkPotion(ctl.session, heroId)} HP.`;
			ctl.autosave();
		} catch (e) {
			message = (e as Error).message;
		}
	}
	const NAMES: Record<Ability, string> = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', wis: 'Wisdom', cha: 'Charisma' };
</script>

<div class="sheet">
	<button class="back" onclick={onBack}>‹ Party</button>
	<header class="head">
		{#if portraitUrl(hero.look.sprite ?? hero.premadeId)}<img src={portraitUrl(hero.look.sprite ?? hero.premadeId)} alt="" width="72" height="72" />{/if}
		<div>
			<h3>{hero.name}</h3>
			<p class="dim">{labelOf(hero)}</p>
			<p>HP <b>{Math.max(0, hero.hp)}/{sheet.hpMax}</b> · AC <b>{sheet.ac.total}</b> · Speed {sheet.speed} ft.</p>
		</div>
	</header>

	<section>
		<div class="xp" aria-label="Experience">
			<div class="bar"><span style:width="{Math.min(100, Math.round(((hero.xp - prevXp) / Math.max(1, nextXp - prevXp)) * 100))}%"></span></div>
			<span class="dim small">{hero.xp} / {nextXp} XP to level {hero.level + 1}</span>
		</div>
		{#if ready && !leveling}<button class="primary" onclick={startLevel}>Level up to {hero.level + 1}</button>{/if}
		{#if leveling}
			<div class="level">
				{#if needsAbility}
					<p><b>Raise one ability by 1</b></p>
					<div class="chips">
						{#each ABILITIES as a (a)}<button class:on={ability === a} onclick={() => (ability = a)}>{NAMES[a]} {hero.base[a]}</button>{/each}
					</div>
				{/if}
				{#if gain > 0}
					<p><b>New feat{gain > 1 ? `s (${gain})` : ''}</b> <span class="dim small">Suggested picks are selected; change them if you like.</span></p>
					<ul class="feats">
						{#each featOptions as f (f.name)}
							<li><button class:on={feats.includes(f.name)} onclick={() => toggleFeat(f.name)}><b>{f.name}</b><span class="dim small">{f.text}</span></button></li>
						{/each}
					</ul>
				{/if}
				<p class="dim small">Skill points go where this class needs them most.</p>
				<div class="row">
					<button onclick={() => (leveling = false)}>Cancel</button>
					<button class="primary" disabled={needsAbility && !ability} onclick={confirmLevel}>Confirm level {hero.level + 1}</button>
				</div>
			</div>
		{/if}
	</section>

	<section>
		<h4>Gear</h4>
		<ul class="slots">
			{#each SLOTS as [slot, label] (slot)}
				<li>
					<span class="dim small">{label}</span>
					{#if hero.equipment[slot]}<b>{ITEMS[hero.equipment[slot]!]?.name}</b><button class="link" onclick={() => doUnequip(slot)}>Take off</button>{:else}<span class="dim">Empty</span>{/if}
				</li>
			{/each}
		</ul>
		{#if bag.length}
			<h4>In the bag</h4>
			<ul class="bagl">
				{#each bag as [id, n] (id)}
					{@const it = ITEMS[id]}
					{@const slot = slotFor(it)}
					{@const problem = slot ? equipProblem(hero, it) : null}
					<li>
						<span><b>{it.name}</b> ×{n}</span>
						{#if slot}
							{#if problem}<span class="dim small">{problem}</span>
							{:else}<span class="dim small">{equipChanges(hero, id).map(formatChange).join(', ') || 'no change'}</span><button onclick={() => doEquip(id)}>Equip</button>{/if}
						{:else if id === 'potionCureLight' && hero.hp < sheet.hpMax}<button onclick={potion}>Drink</button>{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>
	{#if message}<p class="msg" role="status">{message}</p>{/if}
</div>

<style>
	.sheet {
		display: flex;
		flex-direction: column;
		gap: var(--sp-3);
	}
	.back {
		align-self: flex-start;
		background: none;
		border: 0;
		color: var(--accent);
		font-weight: 700;
		cursor: pointer;
		min-height: 36px;
	}
	.head {
		display: flex;
		gap: var(--sp-3);
		align-items: center;
	}
	.head img {
		image-rendering: pixelated;
		border: 2px solid var(--good);
		border-radius: 8px;
	}
	.xp {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.bar {
		height: 10px;
		background: var(--panel-2);
		border-radius: 999px;
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		background: linear-gradient(90deg, var(--gold), var(--gold-bright));
	}
	.small {
		font-size: var(--fs-xs);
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
	.primary {
		background: var(--accent);
		border-color: var(--accent-strong);
		color: #fff;
		margin-top: var(--sp-2);
	}
	.primary:disabled {
		opacity: 0.5;
	}
	.level {
		margin-top: var(--sp-2);
		padding: var(--sp-3);
		border: 2px solid var(--gold);
		border-radius: var(--radius);
		background: #fff;
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.on {
		border-color: var(--accent) !important;
		box-shadow: 0 0 0 2px var(--accent) inset;
		background: #fff;
	}
	.feats {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 6px;
		max-height: 260px;
		overflow-y: auto;
	}
	.feats button {
		width: 100%;
		text-align: left;
		display: flex;
		flex-direction: column;
		padding: var(--sp-2);
		height: 100%;
	}
	.slots,
	.bagl {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.slots li,
	.bagl li {
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		min-height: 44px;
		border-bottom: 1px solid var(--panel-2);
	}
	.slots li > :first-child {
		width: 120px;
	}
	.bagl li > :first-child {
		flex: 1;
	}
	.link {
		background: none;
		border: 0;
		color: var(--accent);
		margin-left: auto;
	}
	.msg {
		padding: var(--sp-2) var(--sp-3);
		background: var(--highlight);
		border-radius: var(--radius-sm);
	}
	h4 {
		margin-bottom: 4px;
	}
</style>
