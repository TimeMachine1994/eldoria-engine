<!-- The plain prototype battle (?seed=N&fight=ghouls|mummy): the rules core with the new HUD, no story or account. -->
<script lang="ts">
	import { page } from '$app/state';
	import { DEFAULT_SEED, isFight, newBattle } from '@eldoria/engine/scenario';
	import BattleView from '#lib/game/BattleView.svelte';

	const seed = Number(page.url.searchParams.get('seed') ?? DEFAULT_SEED);
	const f = page.url.searchParams.get('fight');
	const fight = isFight(f) ? f : 'ghouls';
	const battle = newBattle(seed, fight);
</script>

<svelte:head><title>Battle · Eldoria</title></svelte:head>

<div class="screen"><BattleView {battle} {fight} /></div>

<style>
	.screen {
		position: fixed;
		inset: 0;
	}
</style>
