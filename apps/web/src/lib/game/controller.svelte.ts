/**
 * Runs one game: the field, battles, talks, cutscenes and windows, and cloud saves. The Svelte port of
 * FE-ELDORIA's src/main.ts. Game rules stay in the engine; this only decides what is on screen.
 */
import { Session } from '@eldoria/engine/rpg/session';
import type { GameState } from '@eldoria/engine/rpg/types';
import type { Story } from '@eldoria/engine/story/types';
import type { World } from '@eldoria/engine/world/types';
import type { Battle, Outcome } from '@eldoria/engine/rules/battle';
import { ensureWorldFlags, withWorldFlags } from '@eldoria/engine/world/load';
import { fillDefaults } from '@eldoria/engine/story/engine';
import { FIELD_BATTLES, holdBattle, openFieldBattle, pendingBattle, releaseBattle } from '@eldoria/engine/rpg/battles';
import { battleAftermath, replaceState } from '@eldoria/engine/rpg/aftermath';
import { monsterEntryId, npcEntryId, placeEntryId } from '@eldoria/engine/rpg/codex';
import { endReached, fieldBeat, type EndKey } from '@eldoria/engine/rpg/ending';
import { partyUnitDefs } from '@eldoria/engine/rpg/character';
import { onEvent as tutorialOnEvent, type Hint, type TutorialEvent } from '@eldoria/engine/rpg/tutorial';
import { GAME_ID } from '@eldoria/engine/rpg/save';
import { ALL_FEATURES, canSee, unlocksFor, type Feature } from '@eldoria/engine/view/disclosure';
import type { Cutscene } from '@eldoria/engine/story/types';
import type { ObjectKind } from '@eldoria/engine/world/types';
import { encounterContext, toStory, toWorld, type Campaign } from '@eldoria/schema';
import { encounterAftermath, openEncounter } from '@eldoria/engine/campaign/play';
import { setScriptHost } from '@eldoria/engine/story/scripts';
import type { Sandbox } from '@eldoria/sandbox';
import { scriptHostFor } from '@eldoria/sandbox/host';

export type Overlay =
	| { kind: 'talk'; npc: string }
	| { kind: 'cutscene'; scene: Cutscene }
	| { kind: 'note'; title: string; text: string }
	| { kind: 'menu' }
	| { kind: 'shop'; shopId: string }
	| { kind: 'rest'; rest: 'camp' | 'inn' }
	| { kind: 'result'; won: boolean; headline: string; lines: string[] }
	| { kind: 'end'; key: EndKey };

export type SaveStatus = { state: 'idle' | 'saving' | 'saved' | 'error'; at?: string; message?: string };

export class GameController {
	readonly session: Session;
	readonly story: Story;
	readonly world: World;
	mode = $state<'field' | 'battle'>('field');
	overlays = $state<Overlay[]>([]);
	battle = $state<{ id: string; battle: Battle; looks: Record<string, { color: string; shape: string; sprite?: string }>; sideName: string } | null>(null);
	hint = $state<Hint | null>(null);
	/** The control that just unlocked, with its one-line coach mark. */
	coach = $state<Feature | null>(null);
	saveStatus = $state<SaveStatus>({ state: 'idle' });
	/** Bumps on every session change, so views that read session.state re-render. */
	tick = $state(0);
	private pendingBattles: string[] = [];
	private stepsSinceSave = 0;
	private lastMap = '';
	private saveTimer: ReturnType<typeof setTimeout> | null = null;
	private saving: Promise<void> = Promise.resolve();
	private clock: ReturnType<typeof setInterval> | null = null;
	/** The field scene, while it is mounted (to pause it under windows). */
	field: { pause(): void; resume(): void; isPaused: boolean } | null = null;

	constructor(
		readonly runId: string,
		readonly campaign: Campaign,
		state: GameState,
		sandbox?: Sandbox
	) {
		setScriptHost(
			sandbox && campaign.scripts.length
				? scriptHostFor(sandbox, campaign, {
						onLog: (id, line, error) => (error ? console.warn : console.info)(`[script ${id}] ${line}`),
						party: () =>
							this.session.state.party.members.map((m) => ({ id: m.id, name: m.name, cls: m.cls, race: m.race, level: m.level, hp: m.hp }))
					})
				: null
		);
		this.world = toWorld(campaign);
		this.story = withWorldFlags(toStory(campaign), this.world);
		this.session = new Session(state, this.story);
		ensureWorldFlags(this.session.state.story, this.world);
		fillDefaults(this.story, this.session.state.story);
		this.session.update(() => {});
		this.session.on(() => (this.tick += 1));
		this.session.unlock(placeEntryId(state.world.map));
		this.lastMap = state.world.map;
	}

	/** Start playing: back into a held battle, or onto the field. */
	start(): void {
		this.clock = setInterval(() => {
			if (document.visibilityState === 'visible') this.session.state.playSeconds += 1;
		}, 1000);
		const held = this.reference ? pendingBattle(this.session.state) : (this.session.state.pendingBattle ?? null);
		if (held) this.startBattle(held);
	}

	dispose(): void {
		setScriptHost(null);
		if (this.clock) clearInterval(this.clock);
		if (this.saveTimer) clearTimeout(this.saveTimer);
		void this.flush();
	}

	placeName = (id: string): string => this.world.maps[id]?.title ?? id.replace(/_/g, ' ');
	npcName = (id: string): string => this.world.npcs[id]?.name ?? id;

	// ------------------------------------------------------------ windows
	get top(): Overlay | null {
		return this.overlays.at(-1) ?? null;
	}

	open(o: Overlay): void {
		this.overlays = [...this.overlays, o];
		this.field?.pause();
	}

	/** Close the top window. When the last one closes, the field takes input again and the game saves. */
	close(): void {
		this.overlays = this.overlays.slice(0, -1);
		this.settle();
	}

	/** No window left: start a queued battle, or give the field its input back and save. */
	private settle(): void {
		if (this.overlays.length || this.mode !== 'field') return;
		const next = this.pendingBattles.shift();
		if (next) return this.startBattle(next);
		this.field?.resume();
		this.autosave();
		this.afterOverlays();
	}

	/** Eldoria's own beats: the crypt scene after the ford, then the end-of-chapter screen (shown once each). */
	private afterOverlays(): void {
		if (!this.reference) return;
		const beat = fieldBeat(this.session.state);
		if (beat?.kind === 'cutscene') this.playCutscene(beat.id);
		else if (beat?.kind === 'end') {
			this.session.update((s) => endReached(this.story, s, beat.key, () => this.session.d20()));
			void this.saveNow('auto');
			this.open({ kind: 'end', key: beat.key });
		}
	}

	// ------------------------------------------------------------ tutorial
	tut(e: TutorialEvent | string): void {
		let hint: Hint | null = null;
		let fresh: Feature[] = [];
		this.session.update((s) => {
			hint = tutorialOnEvent(s.tutorial, e as TutorialEvent);
			const t = s.tutorial as typeof s.tutorial & { unlocked?: string[] };
			if (this.learning) {
				fresh = unlocksFor(e, t.unlocked ?? []);
				if (fresh.length) t.unlocked = [...(t.unlocked ?? []), ...fresh.map((f) => f.id)];
			}
		});
		if (hint) this.hint = hint;
		if (fresh.length) this.coach = fresh[0];
	}

	/** The player is learning: controls appear as they are taught (progressive disclosure). */
	get learning(): boolean {
		return this.session.state.tutorial.status !== 'off';
	}

	/** Can the player see this control now? */
	can = (feature: string): boolean => {
		void this.tick;
		const t = this.session.state.tutorial as { unlocked?: string[] };
		return canSee(feature, this.learning, t.unlocked ?? []);
	};

	/** Settings: show every control at once (veterans). */
	showAllControls(): void {
		this.session.update((s) => {
			(s.tutorial as { unlocked?: string[] }).unlocked = [...ALL_FEATURES];
		});
		this.coach = null;
	}

	// ------------------------------------------------------------ field hooks
	fieldHooks() {
		return {
			talk: (npcId: string) => {
				this.tut('world:talked');
				this.session.unlock(npcEntryId(npcId));
				this.open({ kind: 'talk', npc: npcId });
			},
			use: (id: string, kind: ObjectKind, ref: string) => {
				const obj = this.world.maps[this.session.state.world.map]?.objects.find((o) => o.id === id);
				if (kind === 'sign') this.open({ kind: 'note', title: obj?.name ?? 'Sign', text: ref });
				else if (kind === 'chest') {
					this.open({ kind: 'note', title: obj?.name ?? 'Chest', text: ref ? `Found: ${ref}.` : 'It is empty.' });
					this.autosave();
				} else if (kind === 'shop') this.openShop(ref);
				else if (kind === 'camp' || kind === 'inn') this.open({ kind: 'rest', rest: kind });
				else if (kind === 'shrine') this.open({ kind: 'note', title: obj?.name ?? 'Shrine', text: 'Rebuilding a hero comes with the party screen. For now your heroes keep their build.' });
			},
			battle: (id: string) => this.startBattle(id),
			menu: () => {
				this.tut('menu:opened');
				this.open({ kind: 'menu' });
			},
			moved: () => {
				this.tut('world:moved');
				const map = this.session.state.world.map;
				if (map !== this.lastMap) {
					this.lastMap = map;
					this.session.unlock(placeEntryId(map));
					this.autosave();
				} else if (++this.stepsSinceSave >= 25) this.autosave();
			}
		};
	}

	openShop(shopId: string): void {
		this.tut('world:shop-opened');
		this.open({ kind: 'shop', shopId: this.campaign.shops.some((s) => s.id === shopId) ? shopId : (this.campaign.shops[0]?.id ?? shopId) });
	}

	/** After a talk ends: the shop or cutscene or battle it opened. */
	afterTalk(opens: { shop?: string } | undefined, cutscenes: string[], battles: string[]): void {
		this.overlays = this.overlays.slice(0, -1);
		this.pendingBattles.push(...battles);
		if (opens?.shop) return this.openShop(opens.shop);
		if (cutscenes.length) return this.playCutscene(cutscenes[0]);
		this.settle();
	}

	playCutscene(id: string): void {
		const scene = this.story.cutscenes.find((c) => c.id === id);
		if (!scene) return;
		this.session.logLine(`Scene: ${scene.title}`);
		this.open({ kind: 'cutscene', scene });
	}

	/** A cutscene ended with these queued battles. */
	afterCutscene(battles: string[]): void {
		this.pendingBattles.push(...battles);
		this.close();
	}

	// ------------------------------------------------------------ battle
	/** The built-in Eldoria campaign keeps its reference battle code; every other campaign runs its encounters as data. */
	private get reference(): boolean {
		return this.campaign.meta.id === 'eldoria';
	}

	startBattle(battleId: string): void {
		const s = this.session;
		const enc = this.campaign.encounters.find((e) => e.id === battleId);
		const def = this.reference ? FIELD_BATTLES[battleId] : enc ? { title: enc.title, storyMap: enc.storyMap } : undefined;
		if (!def) {
			this.open({ kind: 'note', title: 'Not here yet', text: `There is no battle called ${battleId} yet.` });
			return;
		}
		holdBattle(s.state, battleId);
		void this.saveNow('auto');
		let battle: Battle;
		try {
			battle = this.reference || !enc ? openFieldBattle(s, battleId) : openEncounter(s, encounterContext(this.campaign), enc);
		} catch (e) {
			releaseBattle(s.state);
			this.open({ kind: 'note', title: def.title, text: `The party cannot fight now: ${(e as Error).message}.` });
			return;
		}
		if (def.storyMap === 'market_duel') s.unlock(npcEntryId('theodogre'));
		else s.unlock(...battle.units.filter((u) => u.side !== 'haterades').map((u) => monsterEntryId(u.race)));
		const defs = partyUnitDefs(s.state.party);
		const looks = Object.fromEntries(s.state.party.members.map((m, i) => [defs[i]?.id ?? m.id, m.look]));
		this.overlays = [];
		this.field = null;
		this.battle = { id: battleId, battle, looks, sideName: s.state.party.mode === 'haterades' ? 'The Haterades' : 'Your party' };
		this.mode = 'battle';
		this.tut('battle:started');
	}

	endBattle(outcome: Outcome, b: Battle): void {
		const cur = this.battle;
		if (!cur || cur.battle !== b) return;
		const s = this.session;
		const enc = this.campaign.encounters.find((e) => e.id === cur.id);
		const result = this.reference || !enc ? battleAftermath(s.state, s.story, this.world, cur.id, outcome, b) : encounterAftermath(s.state, s.story, this.world, enc, outcome, b);
		s.update((st) => replaceState(st, result.state));
		if (result.won) this.tut('battle:won');
		this.battle = null;
		this.mode = 'field';
		void this.saveNow('auto');
		this.open({ kind: 'result', won: result.won, headline: result.headline, lines: result.lines });
	}

	// ------------------------------------------------------------ saves
	/** Save soon (debounced), to the autosave slot. */
	autosave(): void {
		this.stepsSinceSave = 0;
		if (this.saveTimer) clearTimeout(this.saveTimer);
		this.saveTimer = setTimeout(() => void this.saveNow('auto'), 1500);
	}

	async flush(): Promise<void> {
		if (this.saveTimer) {
			clearTimeout(this.saveTimer);
			this.saveTimer = null;
			await this.saveNow('auto');
		}
		await this.saving;
	}

	/** Write a slot now. Saves run one after another, newest state each time. */
	saveNow(slot: 'auto' | 'slot1' | 'slot2' | 'slot3'): Promise<void> {
		const run = async () => {
			this.saveStatus = { state: 'saving' };
			const body = JSON.stringify({ game: GAME_ID, version: this.session.state.version, savedAt: new Date().toISOString(), state: this.session.state });
			try {
				const res = await fetch(`/api/runs/${this.runId}/saves/${slot}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 60_000 });
				if (!res.ok) throw new Error((await res.json().catch(() => null))?.message ?? `Save failed (${res.status}).`);
				const { savedAt } = await res.json();
				this.saveStatus = { state: 'saved', at: savedAt };
			} catch (e) {
				this.saveStatus = { state: 'error', message: (e as Error).message };
			}
		};
		this.saving = this.saving.then(run);
		return this.saving;
	}
}
