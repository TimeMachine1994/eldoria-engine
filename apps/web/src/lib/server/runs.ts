import { and, desc, eq } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { newGameState } from '@eldoria/engine/rpg/session';
import { freshName, newCharacter, randomHaterades, startingBag, suggestedBase, suggestedParty } from '@eldoria/engine/rpg/character';
import { CLASSES } from '@eldoria/engine/rpg/srd';
import type { ClassId, PartyRole } from '@eldoria/engine/rpg/types';
import { readEnvelope, metaOf, GAME_ID, BIG_SAVE_BYTES } from '@eldoria/engine/rpg/save';
import { spawnPos } from '@eldoria/engine/world/field';
import { Rng } from '@eldoria/engine/rules/rng';
import { SPRITES, spriteDef } from '@eldoria/engine/rpg/sprites';
import type { Character } from '@eldoria/engine/rpg/types';
import { startTutorial } from '@eldoria/engine/rpg/tutorial';
import type { GameState, Party } from '@eldoria/engine/rpg/types';
import { toStory, toWorld } from '@eldoria/schema';
import { withWorldFlags } from '@eldoria/engine/world/load';
import { db } from '#lib/server/db/index.ts';
import { run, saveSlot, type SlotId } from '#lib/server/db/schema.ts';
import { campaignFor, canPlay } from '#lib/server/campaigns.ts';

export type QuickStart = 'suggested' | 'haterades' | 'custom';
export interface HeroPick {
	sprite: string;
	name: string;
	cls: string;
}
const ROLES: PartyRole[] = ['lead', 'scout', 'caster', 'healer'];

/** The player's own four heroes: a figure (which sets the race), a name and a class each; scores suit the class. */
export function customParty(picks: HeroPick[]): Character[] {
	if (picks.length < 1 || picks.length > 4) error(400, 'Make one to four heroes.');
	const taken: string[] = [];
	return picks.map((p, i) => {
		const fig = spriteDef(p.sprite);
		if (!fig) error(400, `Unknown figure "${p.sprite}".`);
		if (!(p.cls in CLASSES)) error(400, `Unknown class "${p.cls}".`);
		const name = freshName(fig.race, taken, p.name.trim().slice(0, 24) || undefined);
		taken.push(name);
		const cls = p.cls as ClassId;
		return newCharacter({ name, race: fig.race, cls, role: ROLES[i], base: suggestedBase(fig.race, cls), method: 'pointBuy', look: { color: fig.clothes, shape: 'circle', sprite: fig.id } });
	});
}
export const SLOT_IDS: SlotId[] = ['auto', 'slot1', 'slot2', 'slot3'];

/** Give heroes with no figure the first pixel figure of their race (the quick-start party skips the figure picker). */
function withFigures(members: Character[]): Character[] {
	return members.map((m) => {
		if (m.look.sprite) return m;
		const fig = SPRITES.find((f) => f.race === m.race);
		return fig ? { ...m, look: { ...m.look, sprite: fig.id, color: spriteDef(fig.id)?.clothes ?? m.look.color } } : m;
	});
}

/** A new run with a ready party, saved to its autosave slot. Returns the run id. */
export async function createRun(userId: string, opts: { versionId: string; start: QuickStart; name: string; tutorial: boolean; seed?: number; heroes?: HeroPick[] }) {
	if (!(await canPlay(opts.versionId, userId))) error(404, 'That campaign does not exist.');
	const campaign = await campaignFor(opts.versionId, userId);
	if (!campaign) error(400, 'This campaign has problems to fix before it can be played. Open it in the Studio.');
	const seed = (opts.seed ?? Math.floor(Math.random() * 0x7fffffff)) >>> 0;
	const rng = new Rng(seed ^ 0x5eed);
	const members = opts.start === 'haterades' ? randomHaterades(() => rng.next()) : opts.start === 'custom' ? customParty(opts.heroes ?? []) : withFigures(suggestedParty());
	const party: Party = opts.start === 'haterades' ? { mode: 'haterades', members, bag: {} } : { mode: 'custom', members, bag: startingBag(members) };
	const world = toWorld(campaign);
	const story = withWorldFlags(toStory(campaign), world);
	const startMap = world.maps[campaign.meta.start.map];
	const state = newGameState(story, { seed, party, start: startMap ? spawnPos(startMap, campaign.meta.start.spawn) : undefined });
	if (opts.tutorial) startTutorial(state.tutorial);
	else state.tutorial.status = 'off';
	const [row] = await db
		.insert(run)
		.values({ userId, campaignVersionId: opts.versionId, name: opts.name || campaign.meta.title, seed })
		.returning();
	await writeSave(row.id, 'auto', state);
	if (!opts.versionId.startsWith('builtin:') && !opts.versionId.startsWith('draft:')) await (await import('#lib/server/gallery.ts')).countPlay(opts.versionId);
	return row.id;
}

/** The run, only if it belongs to this user. */
export async function ownedRun(userId: string, runId: string) {
	const r = await db.query.run.findFirst({ where: and(eq(run.id, runId), eq(run.userId, userId)) });
	if (!r) error(404, 'That run does not exist.');
	return r;
}

/** Write a state into a slot of a run. The caller must own the run. */
export async function writeSave(runId: string, slot: SlotId, state: GameState) {
	const savedAt = new Date();
	const envelope = { game: GAME_ID, version: state.version, savedAt: savedAt.toISOString(), state };
	const text = JSON.stringify(envelope);
	const bytes = new TextEncoder().encode(text).length;
	if (bytes > BIG_SAVE_BYTES) error(413, 'This save is over 1 MB.');
	const meta = metaOf(slot, state, envelope.savedAt);
	const values = {
		runId,
		slot,
		state: envelope,
		place: meta.place,
		level: meta.level,
		gold: meta.gold,
		playSeconds: Math.round(meta.playSeconds),
		partyNames: meta.partyNames,
		bytes,
		savedAt
	};
	await db
		.insert(saveSlot)
		.values(values)
		.onConflictDoUpdate({ target: [saveSlot.runId, saveSlot.slot], set: values });
	const r = await db.query.run.findFirst({ where: eq(run.id, runId) });
	const campaign = r ? await campaignFor(r.campaignVersionId, r.userId) : null;
	const finished = !!campaign?.quests.some((q) => q.main && state.story.quests[q.id] === 'done');
	await db
		.update(run)
		.set({ lastPlayedAt: savedAt, ...(finished && !r?.completedAt ? { completedAt: savedAt } : {}) })
		.where(eq(run.id, runId));
	return { savedAt: envelope.savedAt, bytes };
}

/** Parse and check a save body from the client (the engine's envelope reader upgrades and repairs it). */
export function parseSaveBody(body: unknown): GameState {
	try {
		return readEnvelope(JSON.stringify(body)).state;
	} catch (e) {
		error(400, (e as Error).message);
	}
}

/** The newest good save of a run. */
export async function latestSave(runId: string) {
	const rows = await db.select().from(saveSlot).where(eq(saveSlot.runId, runId)).orderBy(desc(saveSlot.savedAt));
	for (const r of rows) {
		try {
			return { slot: r.slot, state: readEnvelope(JSON.stringify(r.state)).state };
		} catch {
			/* a damaged slot: try the next newest */
		}
	}
	return null;
}

export async function slotsOf(runId: string) {
	return db
		.select({ slot: saveSlot.slot, place: saveSlot.place, level: saveSlot.level, gold: saveSlot.gold, playSeconds: saveSlot.playSeconds, partyNames: saveSlot.partyNames, savedAt: saveSlot.savedAt })
		.from(saveSlot)
		.where(eq(saveSlot.runId, runId));
}
