/**
 * AI drafting for GMs, with their own provider key. The model writes JSON for one campaign entity (or a script);
 * the server checks it against the campaign schema (and runs scripts in the sandbox, and checks maps for size,
 * terrain and reachability), and sends the problems back for up to two repairs. The result is only a draft: the
 * studio shows it, and the GM applies and saves it. Nothing is applied or published automatically.
 */
import { generateText, type LanguageModel } from 'ai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAI } from '@ai-sdk/openai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { BATTLE_TERRAIN_CHARS, ENTITY_SCHEMAS, type Campaign, type EntityKind } from '@eldoria/schema';
import { DEFAULT_LEGEND, WALKABLE } from '@eldoria/engine/world/types';
import { LEGEND, TERRAIN } from '@eldoria/engine/rules/terrain';
import { ELDORIA_DTS, loadSandbox } from '@eldoria/sandbox';
import type { Provider } from './keys';

export type AiKind = 'script' | 'dialogues' | 'quests' | 'npcs' | 'encounters' | 'cutscenes' | 'battleMaps' | 'fieldMaps' | 'monsters' | 'choices';
export const AI_KINDS: AiKind[] = ['script', 'dialogues', 'quests', 'npcs', 'encounters', 'cutscenes', 'battleMaps', 'fieldMaps', 'monsters', 'choices'];

export function modelFor(provider: Provider, apiKey: string, model: string): LanguageModel {
	if (provider === 'anthropic') return createAnthropic({ apiKey })(model);
	if (provider === 'openai') return createOpenAI({ apiKey })(model);
	return createGoogleGenerativeAI({ apiKey })(model);
}

/** What the model may refer to, so references come out valid. Kept short: ids and names, not whole entities. */
export function campaignBrief(c: Campaign): string {
	const ids = (k: EntityKind, label = 'id') => (c[k] as Array<{ id: string }>).map((e) => e.id).slice(0, 80).join(', ') || '(none)';
	const flags = Object.entries({ ...c.flags, ...c.fieldFlags })
		.slice(0, 80)
		.map(([k, f]) => `${k} (${f.type}${f.values ? `: ${f.values.join('|')}` : ''}, default ${JSON.stringify(f.default)})`)
		.join('; ');
	return [
		`Campaign "${c.meta.title}": ${c.meta.blurb}`,
		`Flags: ${flags || '(none)'}`,
		`Quests: ${ids('quests')}`,
		`Choices: ${ids('choices')}`,
		`Cutscenes: ${ids('cutscenes')}`,
		`NPCs: ${c.npcs.map((n) => `${n.id} (${n.name})`).slice(0, 60).join(', ') || '(none)'}`,
		`Field maps: ${ids('fieldMaps')}`,
		`Battle maps: ${c.battleMaps.map((m) => `${m.id} (${m.rows[0]?.length}x${m.rows.length})`).join(', ') || '(none)'}`,
		`Encounters: ${ids('encounters')}`,
		`Monsters: ${c.monsters.map((m) => `${m.id} (${m.label})`).slice(0, 40).join(', ') || '(none)'}`,
		`Items: ${ids('items')}`,
		`Shops: ${ids('shops')}`,
		`Scripts: ${ids('scripts')}`
	].join('\n');
}

const FORMAT: Record<Exclude<AiKind, 'script'>, string> = {
	dialogues:
		'A dialogue tree: { id, npc, nodes: [{ id, root?, when?, lines: string[], options?: [{ text, goto?, end?, effects?, when? }] }] }. At least one root node with no "when". Every option must goto a node id or end: true. Lines are short (one or two sentences), plain words, quotes for speech.',
	quests: 'A quest: { id, title, source, summary, goals?: [{ id, when?, text }], unlock_when?, on_done?: Effect[] }. The first goal has no "when".',
	npcs: 'An NPC: { id, name, look: { color: "#rrggbb", shape: "circle"|"square"|"diamond"|"hex", sprite?: one of human-1, human-2, human-3, elf-1, elf-2, halfelf-1, dwarf-1, dwarf-2, halfling-1, gnome-1, halforc-1, halforc-2 }, home: a field map id, bio, codex: "person.<id>" }.',
	encounters:
		'An encounter: { id, title, map: a battle map id, party: { who: "all", squares: [[x,y],...] (up to 7, on passable squares) }, foes: [{ id, monster: a monster id, at: [x,y] }], rewards: { xpEach, gold }, text: { winHeadline?, won?: string[], lost?: string[] } }. Squares are [x, y] from 0 at the top left; party and foes never share a square.',
	cutscenes:
		'A cutscene: { id, title, source, location, cast: NPC ids, lines: [ { stage: "..." } | { say: { who: NPC id or party.lead|party.scout|party.caster|party.healer, text } } | { do: Effect[] } | { choice: choice id } ] }.',
	battleMaps: `A battle map: { id, name, rows: string[] } with every row the same length, 8 to 20 wide and 6 to 14 tall, using only these characters: ${Object.entries(LEGEND).map(([ch, t]) => `${ch}=${TERRAIN[t].name}`).join(', ')}. Leave open ground for two sides to meet.`,
	fieldMaps: `A field map's tiles: { tiles: string[] } with every row the same length (10 to 30 wide, 8 to 20 tall), using only: ${Object.entries(DEFAULT_LEGEND).map(([ch, t]) => `${ch}=${t}`).join(', ')}. Border it with trees or walls; keep the walkable ground connected.`,
	monsters:
		'A creature stat block (D&D 3.5e SRD numbers): { id, name, short (max 12 chars), side: "monsters", type: "humanoid"|"undead"|"vermin", race, label, hp, ac, touchAc, flatFootedAc, dexMod, strMod, init, speedFt, fort, ref, will, feats: string[], attacks: [{ name, bonus, dice: "1d6", dmgMod, crit: "x2" or "19-20/x2", mode: "melee"|"thrown"|"projectile", rangeIncrement? }], fullAttack? }.',
	choices: 'A story choice: { id, title, source, prompt, options: [{ id, text, effects: Effect[], short_term, long_term }] }.'
};

const EFFECTS =
	'Effects (each one key): { set: { flag: value } }, { add: { intFlag: n } }, { quest: { questId: "available"|"active"|"done"|"failed" } }, { cutscene: id }, { offer: choiceId }, { battle: encounterId }, { check: { skill, dc, on_success: Effect[], on_fail: Effect[] } }. Conditions: { flag, is|not|gte|lte|in }, { quest, is }, { party_has: "class:wizard" }, { all|any|none: [...] }. Use only flags, quests and ids that exist; never invent flags.';

function extractJson(text: string): unknown {
	const fence = /```(?:json)?\s*([\s\S]*?)```/.exec(text);
	const body = fence ? fence[1] : text;
	const start = body.indexOf('{');
	const end = body.lastIndexOf('}');
	if (start < 0 || end < start) throw new Error('The answer had no JSON object.');
	return JSON.parse(body.slice(start, end + 1));
}

function mapProblems(rows: string[], legend: Record<string, string>, walk: (ch: string) => boolean): string[] {
	const out: string[] = [];
	if (!Array.isArray(rows) || !rows.length) return ['rows must be a non-empty list of strings'];
	const w = rows[0].length;
	rows.forEach((r, y) => {
		if (typeof r !== 'string') return out.push(`row ${y} is not a string`);
		if (r.length !== w) out.push(`row ${y} has ${r.length} characters, row 0 has ${w}`);
		for (const ch of r) if (!legend[ch]) out.push(`row ${y} uses "${ch}", which is not in the legend`);
	});
	if (out.length) return out.slice(0, 12);
	const open: Array<[number, number]> = [];
	rows.forEach((r, y) => [...r].forEach((ch, x) => walk(ch) && open.push([x, y])));
	if (open.length < (w * rows.length) / 3) out.push('less than a third of the squares can be walked on; open it up');
	const seen = new Set<string>([open[0]?.join(',')]);
	const stack = open.slice(0, 1);
	while (stack.length) {
		const [x, y] = stack.pop()!;
		for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
			const nx = x + dx, ny = y + dy;
			if (!walk(rows[ny]?.[nx] ?? '#') || seen.has(`${nx},${ny}`)) continue;
			seen.add(`${nx},${ny}`);
			stack.push([nx, ny]);
		}
	}
	if (open.length && seen.size < open.length * 0.9) out.push(`only ${seen.size} of ${open.length} walkable squares connect; join the separate areas`);
	return out;
}

export interface Draft {
	value: unknown;
	notes: string[];
	attempts: number;
	usage: { inputTokens?: number; outputTokens?: number };
}

/** Ask the model for one draft, check it, and repair it up to twice with the problems found. */
export async function draft(model: LanguageModel, kind: AiKind, prompt: string, campaign: Campaign, current?: unknown): Promise<Draft> {
	const flagsAtDefault = Object.fromEntries(Object.entries({ ...campaign.flags, ...campaign.fieldFlags }).map(([k, f]) => [k, f.default]));
	const system = [
		'You help a game master build a campaign for Eldoria, a tactics RPG on D&D 3.5e rules in the style of the GBA Fire Emblem games. Write in plain, short sentences.',
		'Answer with exactly one JSON object and nothing else.',
		kind === 'script'
			? `Write { "source": string, "hooks": ["effect"] or ["condition"], "description": string }. "source" is JavaScript that defines function run(ctx). The ctx API:\n${ELDORIA_DTS}\nNo Math.random or Date: use ctx.dice. A condition returns true or false; an effect calls ctx.set / ctx.add / ctx.setQuest / ...`
			: `${FORMAT[kind]}\n${EFFECTS}`,
		`What exists in this campaign:\n${campaignBrief(campaign)}`
	].join('\n\n');
	const messages: Array<{ role: 'user' | 'assistant'; content: string }> = [
		{ role: 'user', content: `${prompt}${current ? `\n\nThe current version, to change rather than replace:\n${JSON.stringify(current).slice(0, 6000)}` : ''}` }
	];
	const usage = { inputTokens: 0, outputTokens: 0 };
	let last: unknown = null;
	let problems: string[] = [];
	for (let attempt = 1; attempt <= 3; attempt++) {
		const res = await generateText({ model, system, messages, maxOutputTokens: 6000 });
		usage.inputTokens += res.usage.inputTokens ?? 0;
		usage.outputTokens += res.usage.outputTokens ?? 0;
		try {
			last = extractJson(res.text);
			problems = await check(kind, last, flagsAtDefault, current);
		} catch (e) {
			problems = [(e as Error).message];
		}
		if (!problems.length) return { value: finish(kind, last, current), notes: [], attempts: attempt, usage };
		messages.push({ role: 'assistant', content: res.text }, { role: 'user', content: `Fix these problems and answer with the whole corrected JSON object:\n- ${problems.join('\n- ')}` });
	}
	return { value: last ? finish(kind, last, current) : null, notes: problems, attempts: 3, usage };
}

/** Field-map drafts are only tiles: keep the map's own spawns, people and objects. */
function finish(kind: AiKind, value: unknown, current: unknown): unknown {
	if (kind === 'fieldMaps' && current && typeof current === 'object') return { ...(current as object), tiles: (value as { tiles: string[] }).tiles };
	return value;
}

async function check(kind: AiKind, value: unknown, flags: Record<string, unknown>, current: unknown): Promise<string[]> {
	if (kind === 'script') {
		const v = value as { source?: string; hooks?: string[] };
		if (typeof v.source !== 'string') return ['"source" must be a string'];
		const sb = await loadSandbox();
		const r = sb.run(v.source, { flags: flags as Record<string, string>, quests: {}, seed: 1 });
		return r.ok ? [] : [`running the script failed: ${r.error}`];
	}
	if (kind === 'battleMaps') {
		const rows = (value as { rows: string[] }).rows;
		const p = mapProblems(rows, LEGEND as Record<string, string>, (ch) => !!LEGEND[ch] && TERRAIN[LEGEND[ch]].passable);
		if (p.length) return p;
		return schemaProblems('battleMaps', value);
	}
	if (kind === 'fieldMaps') {
		const tiles = (value as { tiles: string[] }).tiles;
		const p = mapProblems(tiles, DEFAULT_LEGEND, (ch) => WALKABLE.has(DEFAULT_LEGEND[ch]));
		if (p.length) return p;
		return current ? schemaProblems('fieldMaps', finish(kind, value, current)) : [];
	}
	return schemaProblems(kind as EntityKind, value);
}

function schemaProblems(kind: EntityKind, value: unknown): string[] {
	const r = ENTITY_SCHEMAS[kind].safeParse(value);
	return r.success ? [] : r.error.issues.slice(0, 12).map((i) => `${i.path.join('.') || '(top)'}: ${i.message}`);
}

export { BATTLE_TERRAIN_CHARS };
