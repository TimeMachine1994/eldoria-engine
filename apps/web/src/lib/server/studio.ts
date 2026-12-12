/**
 * The GM studio's storage. A draft campaign is one row per entity (campaign_entity), plus three singleton rows
 * (meta, flags, fieldFlags), so each edit saves small and two tabs notice each other through `revision`.
 * Publishing compiles the rows into one document, checks it, and stores an immutable version.
 */
import { and, desc, eq, inArray, max } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { put } from '@vercel/blob';
import { BLOB_READ_WRITE_TOKEN } from '$app/env/private';
import {
	Campaign,
	ENTITY_KINDS,
	ENTITY_SCHEMAS,
	SCHEMA_VERSION,
	SINGLETON_KINDS,
	SINGLETON_SCHEMAS,
	validateCampaign,
	type CampaignInput,
	type EntityKind,
	type Issue,
	type SingletonKind
} from '@eldoria/schema';
import { db } from '#lib/server/db/index.ts';
import { campaign, campaignEntity, campaignVersion, type Visibility } from '#lib/server/db/schema.ts';
import { campaignFor } from '#lib/server/campaigns.ts';

export type Kind = EntityKind | SingletonKind;
export const isKind = (k: string): k is Kind => (ENTITY_KINDS as readonly string[]).includes(k) || (SINGLETON_KINDS as readonly string[]).includes(k);
const SINGLE = '_';

/** A campaign with one walkable map and nothing else: the smallest thing that passes every check. */
export function blankCampaign(title: string): CampaignInput {
	return {
		schemaVersion: SCHEMA_VERSION,
		meta: { id: 'new', title, start: { map: 'start' }, party: { modes: ['custom', 'haterades'] } },
		flags: {},
		quests: [],
		choices: [],
		cutscenes: [],
		storyMaps: [],
		npcs: [],
		dialogues: [],
		fieldMaps: [
			{
				id: 'start',
				title: 'First map',
				tiles: ['TTTTTTTTTT', 'T........T', 'T........T', 'T...==...T', 'T........T', 'TTTTTTTTTT'],
				spawns: [{ id: 'start', x: 4, y: 4, facing: 'up' }],
				exits: [],
				npcs: [],
				objects: [],
				triggers: []
			}
		],
		battleMaps: [],
		monsters: [],
		encounters: [],
		items: [],
		shops: []
	};
}

function rowsOf(campaignId: string, doc: CampaignInput) {
	const rows: Array<typeof campaignEntity.$inferInsert> = [];
	for (const k of SINGLETON_KINDS) rows.push({ campaignId, kind: k, entityId: SINGLE, data: (doc as Record<string, unknown>)[k] ?? {} });
	for (const k of ENTITY_KINDS) for (const e of ((doc as Record<string, unknown>)[k] as Array<{ id: string }> | undefined) ?? []) rows.push({ campaignId, kind: k, entityId: e.id, data: e });
	return rows;
}

const slugify = (t: string) =>
	t
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 40) || 'campaign';

/** A new draft: blank, or a full copy of a published campaign (fork). */
export async function createCampaign(ownerId: string, opts: { title: string; from?: string }) {
	const source = opts.from ? await campaignFor(opts.from) : null;
	if (opts.from && !source) error(404, 'That campaign does not exist.');
	const doc: CampaignInput = source ? structuredClone(source) : blankCampaign(opts.title);
	doc.meta = { ...doc.meta, title: opts.title };
	const [row] = await db
		.insert(campaign)
		.values({ ownerId, title: opts.title, slug: `${slugify(opts.title)}-${crypto.randomUUID().slice(0, 6)}`, blurb: doc.meta.blurb ?? '', forkedFromVersionId: opts.from ?? null })
		.returning();
	const rows = rowsOf(row.id, doc);
	for (let i = 0; i < rows.length; i += 50) await db.insert(campaignEntity).values(rows.slice(i, i + 50));
	return row.id;
}

export async function myCampaigns(ownerId: string) {
	return db.select().from(campaign).where(eq(campaign.ownerId, ownerId)).orderBy(desc(campaign.updatedAt));
}

/** The campaign row, only for its owner. */
export async function ownedCampaign(ownerId: string, id: string) {
	const c = await db.query.campaign.findFirst({ where: and(eq(campaign.id, id), eq(campaign.ownerId, ownerId)) });
	if (!c || c.deletedAt) error(404, 'That campaign does not exist.');
	return c;
}

/** All draft rows put back together as a campaign document (not yet checked). */
export async function assemble(campaignId: string): Promise<CampaignInput> {
	const rows = await db.select().from(campaignEntity).where(eq(campaignEntity.campaignId, campaignId));
	const doc: Record<string, unknown> = { schemaVersion: SCHEMA_VERSION };
	for (const k of ENTITY_KINDS) doc[k] = [];
	for (const r of rows) {
		if ((SINGLETON_KINDS as readonly string[]).includes(r.kind)) doc[r.kind] = r.data;
		else if (Array.isArray(doc[r.kind])) (doc[r.kind] as unknown[]).push(r.data);
	}
	for (const k of ENTITY_KINDS) (doc[k] as Array<{ id: string }>).sort((a, b) => a.id.localeCompare(b.id));
	return doc as unknown as CampaignInput;
}

/** Parse and check a draft: schema problems first (they stop the deeper checks), then validateCampaign. */
export function check(doc: CampaignInput): { campaign: Campaign | null; issues: Issue[] } {
	const parsed = Campaign.safeParse(doc);
	if (!parsed.success) {
		return {
			campaign: null,
			issues: parsed.error.issues.slice(0, 50).map((i) => {
				const [kind, index] = i.path as [string, number | string];
				const list = (doc as Record<string, unknown>)[kind];
				const entityId = Array.isArray(list) && typeof index === 'number' ? (list[index] as { id?: string })?.id : undefined;
				return { severity: 'error' as const, kind: kind as Issue['kind'], entityId, message: `${i.path.slice(2).join('.') || i.path.join('.')}: ${i.message}` };
			})
		};
	}
	return { campaign: parsed.data, issues: validateCampaign(parsed.data) };
}

export async function entityRows(campaignId: string, kind: Kind) {
	return db
		.select()
		.from(campaignEntity)
		.where(and(eq(campaignEntity.campaignId, campaignId), eq(campaignEntity.kind, kind)));
}

export async function entityRow(campaignId: string, kind: Kind, entityId: string) {
	return db.query.campaignEntity.findFirst({
		where: and(eq(campaignEntity.campaignId, campaignId), eq(campaignEntity.kind, kind), eq(campaignEntity.entityId, entityId))
	});
}

export type SaveResult = { ok: true; entityId: string; revision: number } | { ok: false; status: 400 | 409; message: string; issues?: string[] };

/**
 * Save one entity. `revision` must match the stored row (409 otherwise: someone saved it in another tab).
 * A changed id renames the row. Singletons keep the id "_".
 */
export async function saveEntity(campaignId: string, kind: Kind, entityId: string, data: unknown, revision: number | null): Promise<SaveResult> {
	const singleton = (SINGLETON_KINDS as readonly string[]).includes(kind);
	const schema = singleton ? SINGLETON_SCHEMAS[kind as SingletonKind] : ENTITY_SCHEMAS[kind as EntityKind];
	const parsed = schema.safeParse(data);
	if (!parsed.success) return { ok: false, status: 400, message: 'This does not fit the format.', issues: parsed.error.issues.slice(0, 20).map((i) => `${i.path.join('.') || '(top)'}: ${i.message}`) };
	const newId = singleton ? SINGLE : (parsed.data as { id: string }).id;
	const existing = entityId === 'new' ? null : await entityRow(campaignId, kind, entityId);
	if (existing && revision !== null && existing.revision !== revision) return { ok: false, status: 409, message: 'Someone saved this in another tab. Reload to see their version.' };
	if (newId !== entityId && (await entityRow(campaignId, kind, newId))) return { ok: false, status: 400, message: `There is already one with the id "${newId}".` };
	const next = (existing?.revision ?? 0) + 1;
	if (existing && newId !== entityId) await db.delete(campaignEntity).where(and(eq(campaignEntity.campaignId, campaignId), eq(campaignEntity.kind, kind), eq(campaignEntity.entityId, entityId)));
	await db
		.insert(campaignEntity)
		.values({ campaignId, kind, entityId: newId, data: parsed.data, revision: next })
		.onConflictDoUpdate({ target: [campaignEntity.campaignId, campaignEntity.kind, campaignEntity.entityId], set: { data: parsed.data, revision: next } });
	await db.update(campaign).set({ updatedAt: new Date(), ...(kind === 'meta' ? { title: (parsed.data as { title: string }).title, blurb: (parsed.data as { blurb?: string }).blurb ?? '' } : {}) }).where(eq(campaign.id, campaignId));
	return { ok: true, entityId: newId, revision: next };
}

export async function deleteEntity(campaignId: string, kind: EntityKind, entityId: string) {
	await db.delete(campaignEntity).where(and(eq(campaignEntity.campaignId, campaignId), eq(campaignEntity.kind, kind), eq(campaignEntity.entityId, entityId)));
	await db.update(campaign).set({ updatedAt: new Date() }).where(eq(campaign.id, campaignId));
}

async function sha256(text: string) {
	const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compile, check and store an immutable version; then set the campaign's visibility. */
export async function publish(campaignId: string, opts: { changelog: string; visibility: Exclude<Visibility, 'draft'> }) {
	const { campaign: doc, issues } = check(await assemble(campaignId));
	const errors = issues.filter((i) => i.severity === 'error');
	if (!doc || errors.length) return { ok: false as const, issues: errors };
	const text = JSON.stringify(doc);
	const contentHash = await sha256(text);
	const [{ n }] = await db.select({ n: max(campaignVersion.number) }).from(campaignVersion).where(eq(campaignVersion.campaignId, campaignId));
	const number = (n ?? 0) + 1;
	let blobUrl = `inline:${contentHash}`;
	let inline: unknown = doc;
	if (BLOB_READ_WRITE_TOKEN) {
		const res = await put(`campaigns/${campaignId}/v${number}-${contentHash.slice(0, 12)}.json`, text, {
			access: 'public',
			contentType: 'application/json',
			addRandomSuffix: false,
			token: BLOB_READ_WRITE_TOKEN
		});
		blobUrl = res.url;
		inline = null;
	}
	const [v] = await db
		.insert(campaignVersion)
		.values({ campaignId, number, blobUrl, document: inline, contentHash, schemaVersion: SCHEMA_VERSION, changelog: opts.changelog })
		.returning();
	await db.update(campaign).set({ latestVersionId: v.id, visibility: opts.visibility }).where(eq(campaign.id, campaignId));
	return { ok: true as const, version: v };
}

export async function versionsOf(campaignId: string) {
	return db
		.select({ id: campaignVersion.id, number: campaignVersion.number, changelog: campaignVersion.changelog, publishedAt: campaignVersion.publishedAt })
		.from(campaignVersion)
		.where(eq(campaignVersion.campaignId, campaignId))
		.orderBy(desc(campaignVersion.number));
}

export async function softDelete(campaignId: string) {
	await db.update(campaign).set({ deletedAt: new Date(), visibility: 'draft' }).where(eq(campaign.id, campaignId));
}

export { inArray };
