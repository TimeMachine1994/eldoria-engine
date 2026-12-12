<!--
	Make your own four heroes. Each slot has a job (lead, scout, caster, healer) with a sensible class already picked
	(good defaults, Hick); tap a figure to choose a look and race, type a name or leave it for us. One slot is open
	at a time, so the screen never shows 48 figures at once (chunking).
-->
<script lang="ts">
	import { SPRITES, spriteSvg } from '@eldoria/engine/rpg/sprites';
	import { CLASSES, RACES } from '@eldoria/engine/rpg/srd';

	export interface Pick {
		sprite: string;
		name: string;
		cls: string;
	}
	let { heroes = $bindable() }: { heroes: Pick[] } = $props();
	const ROLES = [
		['Lead', 'Front line: takes the hits.'],
		['Scout', 'Moves first, strikes where it hurts.'],
		['Caster', 'Spells from the back row.'],
		['Healer', 'Keeps everyone standing.']
	];
	let open = $state(0);
</script>

<div class="maker">
	<ol class="slots">
		{#each heroes as h, i (i)}
			<li>
				<button type="button" class="slot" class:on={open === i} onclick={() => (open = i)} aria-expanded={open === i}>
					<img src={spriteSvg(h.sprite)} alt="" width="40" height="40" />
					<span><b>{h.name || ROLES[i][0]}</b><span class="dim small">{RACES[SPRITES.find((s) => s.id === h.sprite)!.race].name} {CLASSES[h.cls as keyof typeof CLASSES].name}</span></span>
				</button>
			</li>
		{/each}
	</ol>
	{#each heroes as h, i (i)}
		{#if open === i}
			<div class="editor">
				<p class="dim small"><b>{ROLES[i][0]}</b>: {ROLES[i][1]}</p>
				<div class="figs" role="radiogroup" aria-label="Figure">
					{#each SPRITES as s (s.id)}
						<button type="button" role="radio" aria-checked={h.sprite === s.id} class:on={h.sprite === s.id} title={s.label} onclick={() => (h.sprite = s.id)}>
							<img src={spriteSvg(s.id)} alt={s.label} width="40" height="40" />
						</button>
					{/each}
				</div>
				<div class="two">
					<label class="f"><span>Name</span><input bind:value={h.name} maxlength="24" placeholder="Leave empty to get one" /></label>
					<label class="f"
						><span>Class</span>
						<select bind:value={h.cls}>
							{#each Object.values(CLASSES) as c (c.id)}<option value={c.id}>{c.name}</option>{/each}
						</select></label
					>
				</div>
			</div>
		{/if}
	{/each}
</div>

<style>
	.maker {
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.slots {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
		gap: 6px;
	}
	.slot {
		width: 100%;
		display: flex;
		align-items: center;
		gap: var(--sp-2);
		padding: 6px;
		min-height: var(--target);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius);
		background: var(--panel-2);
		cursor: pointer;
		text-align: left;
	}
	.slot span {
		display: flex;
		flex-direction: column;
	}
	.on {
		border-color: var(--accent) !important;
		background: #fff !important;
		box-shadow: 0 0 0 2px var(--accent) inset;
	}
	img {
		image-rendering: pixelated;
	}
	.editor {
		padding: var(--sp-3);
		border: 1px solid var(--panel-2);
		border-radius: var(--radius);
		background: #fff;
		display: flex;
		flex-direction: column;
		gap: var(--sp-2);
	}
	.figs {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(52px, 1fr));
		gap: 4px;
	}
	.figs button {
		min-height: 52px;
		border: var(--border) solid var(--panel-2);
		border-radius: var(--radius-sm);
		background: var(--panel-2);
		cursor: pointer;
	}
	.two {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--sp-2);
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
		min-height: 44px;
		padding: 0 var(--sp-2);
		border: var(--border) solid var(--edge);
		border-radius: var(--radius-sm);
		font-weight: 400;
	}
	.small {
		font-size: var(--fs-xs);
	}
</style>
