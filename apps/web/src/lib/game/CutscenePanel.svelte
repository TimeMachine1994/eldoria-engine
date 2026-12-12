<!--
	A story cutscene as a panel (FE-ELDORIA cutsceneView): stage lines, spoken lines with the speaker, effects applied,
	and story choices as answers. Continue is the first answer, so Enter or 1 always goes on; Skip jumps to the next
	choice (choices are never skipped). Staging lines (walks, camera) play only on the field and are skipped here.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { STAGING_KINDS, type Cutscene, type CutsceneLine } from '@eldoria/engine/story/types';
	import { offered, optionsFor, promptFor, test } from '@eldoria/engine/story/engine';
	import type { NodeView } from '@eldoria/engine/world/dialogue';
	import type { GameController } from './controller.svelte';
	import TalkBox from './TalkBox.svelte';
	import { portraitUrl } from './phaser';

	// Keyed per talk, scene or shop: the props are read once.
	const props: { game: GameController; scene: Cutscene } = $props();
	const ctl = untrack(() => props.game);
	const scene = untrack(() => props.scene);
	const s = ctl.session;
	const startBattles = s.state.story.battles.length;
	let i = 0;
	let speaker = $state(scene.title);
	let look = $state<{ color?: string; sprite?: string } | undefined>(undefined);
	let node = $state<NodeView | null>(null);
	let choiceId: string | null = null;
	let ended = false;

	const isStaging = (l: CutsceneLine) => STAGING_KINDS.some((k) => k in l);
	function who(id: string) {
		if (id.startsWith('party.')) {
			const role = id.slice(6);
			const m = s.state.party.members;
			const c = m.find((x) => x.role === role) ?? m.find((x) => x.hp > 0) ?? m[0];
			return { name: c?.name ?? 'You', look: c?.look };
		}
		const n = ctl.world.npcs[id];
		return { name: n?.name ?? id, look: n?.look };
	}
	const CONTINUE = [
		{ index: 0, text: 'Continue' },
		{ index: 1, text: 'Skip scene' }
	];

	/** Show one line; false when it shows nothing and the scene goes straight on. */
	function show(line: CutsceneLine): boolean {
		choiceId = null;
		if (isStaging(line)) return false;
		if ('do' in line) {
			s.effects(line.do);
			return false;
		}
		if ('choice' in line) {
			const c = s.story.choices.find((x) => x.id === line.choice);
			if (!c || !offered(c, s.state.story)) return false;
			const list = optionsFor(c, s.state.story);
			if (!list.length) return false;
			choiceId = c.id;
			speaker = scene.title;
			look = undefined;
			node = {
				id: c.id,
				speaker: scene.title,
				lines: [promptFor(c, s.state.story) || c.title || 'Choose.'],
				choiceTitle: c.title,
				options: list.map((o, n) => ({ index: n, text: o.text ?? o.id, choice: { id: c.id, option: o.id, shortTerm: o.short_term, longTerm: o.long_term } }))
			};
			return true;
		}
		if ('stage' in line) {
			speaker = scene.title;
			look = undefined;
			node = { id: `l${i}`, speaker, lines: [line.stage], options: CONTINUE };
		} else if ('say' in line) {
			const w = who(line.say.who);
			speaker = w.name;
			look = w.look;
			node = { id: `l${i}`, speaker, lines: [line.say.text], options: CONTINUE };
		}
		return true;
	}
	function next() {
		while (i < scene.lines.length) {
			const line = scene.lines[i++];
			if (!test(line.when, s.state.story)) continue;
			if (show(line)) return;
		}
		end();
	}
	function skip() {
		while (i < scene.lines.length) {
			const line = scene.lines[i];
			if (test(line.when, s.state.story) && 'choice' in line) return next();
			i++;
			if (test(line.when, s.state.story) && 'do' in line) s.effects(line.do);
		}
		end();
	}
	function end() {
		if (ended) return;
		ended = true;
		ctl.afterCutscene(s.state.story.battles.slice(startBattles));
	}
	function pick(index: number) {
		if (choiceId && node) {
			const o = node.options[index]?.choice;
			if (o) s.choose(choiceId, o.option);
			return next();
		}
		if (index === 1) skip();
		else next();
	}
	next();
</script>

<TalkBox {speaker} color={look?.color} portrait={portraitUrl(look?.sprite)} {node} instant={s.state.settings.reducedMotion} onPick={pick} onClose={() => !choiceId && skip()} />
