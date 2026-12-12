<!-- A talk with an NPC: the engine's DialogueRun (world/dialogue.ts) drawn in the talk box. -->
<script lang="ts">
	import { untrack } from 'svelte';
	import { startDialogue, type DialogueRun } from '@eldoria/engine/world/dialogue';
	import type { GameController } from './controller.svelte';
	import TalkBox from './TalkBox.svelte';
	import { portraitUrl } from './phaser';

	// Keyed per talk, scene or shop: the props are read once.
	const props: { game: GameController; npc: string } = $props();
	const ctl = untrack(() => props.game);
	const npc = untrack(() => props.npc);
	const s = ctl.session;
	const def = ctl.world.npcs[npc];
	const startCut = s.state.story.cutscenes.length;
	const startBattles = s.state.story.battles.length;
	const run: DialogueRun = startDialogue(ctl.world, s.story, s.state, npc, s.state.world.map, {
		effects: (e) => s.effects(e),
		choose: (c, o) => s.choose(c, o),
		changed: () => s.update(() => {})
	});
	if (def?.codex) s.unlock(def.codex);
	s.update(() => {});
	let node = $state(run.node);
	let done = false;

	function finish() {
		if (done) return;
		done = true;
		run.end();
		const st = s.state.story;
		ctl.afterTalk(run.opens, st.cutscenes.slice(startCut), st.battles.slice(startBattles));
	}
	function pick(i: number) {
		const next = run.choose(i);
		if (!next) return finish();
		node = next;
	}
</script>

<TalkBox
	speaker={def?.name ?? npc}
	color={def?.look.color}
	portrait={portraitUrl(def?.look.sprite)}
	{node}
	instant={s.state.settings.reducedMotion}
	onPick={pick}
	onClose={finish}
/>
