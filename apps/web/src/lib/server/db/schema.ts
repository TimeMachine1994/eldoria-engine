import { sql } from 'drizzle-orm';
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';
import { user } from './auth.schema';

const id = () => text('id').primaryKey().$defaultFn(() => crypto.randomUUID());
const now = (name: string) =>
	integer(name, { mode: 'timestamp_ms' })
		.default(sql`(cast(unixepoch('subsecond') * 1000 as integer))`)
		.notNull();
const owner = (name: string) =>
	text(name)
		.notNull()
		.references(() => user.id, { onDelete: 'cascade' });
const json = <T>(name: string) => text(name, { mode: 'json' }).$type<T>();

export type Visibility = 'draft' | 'unlisted' | 'public';
export type SlotId = 'auto' | 'slot1' | 'slot2' | 'slot3';
export type AssetKind = 'sprite' | 'portrait' | 'painting' | 'tileset' | 'cover' | 'audio';

/** Per-user game data that is not auth: display name, play settings, tutorial and UI disclosure state. */
export const profile = sqliteTable('profile', {
	userId: owner('user_id').primaryKey(),
	displayName: text('display_name').notNull(),
	settings: json<Record<string, unknown>>('settings').notNull().default({}),
	tutorial: json<Record<string, unknown>>('tutorial').notNull().default({}),
	/** UI features the player has unlocked (progressive disclosure), e.g. "battle.tactics". */
	disclosure: json<string[]>('disclosure').notNull().default([]),
	createdAt: now('created_at')
});

export const campaign = sqliteTable(
	'campaign',
	{
		id: id(),
		ownerId: owner('owner_id'),
		slug: text('slug').notNull(),
		title: text('title').notNull(),
		blurb: text('blurb').notNull().default(''),
		visibility: text('visibility').$type<Visibility>().notNull().default('draft'),
		forkedFromVersionId: text('forked_from_version_id'),
		latestVersionId: text('latest_version_id'),
		coverAssetId: text('cover_asset_id'),
		createdAt: now('created_at'),
		updatedAt: now('updated_at').$onUpdate(() => new Date()),
		deletedAt: integer('deleted_at', { mode: 'timestamp_ms' })
	},
	(t) => [uniqueIndex('campaign_slug_idx').on(t.slug), index('campaign_owner_idx').on(t.ownerId), index('campaign_visibility_idx').on(t.visibility)]
);

/** The working draft, one row per entity, so edits save small and two tabs can detect each other (revision). */
export const campaignEntity = sqliteTable(
	'campaign_entity',
	{
		campaignId: text('campaign_id')
			.notNull()
			.references(() => campaign.id, { onDelete: 'cascade' }),
		kind: text('kind').notNull(),
		entityId: text('entity_id').notNull(),
		data: json<unknown>('data').notNull(),
		revision: integer('revision').notNull().default(1),
		updatedAt: now('updated_at').$onUpdate(() => new Date())
	},
	(t) => [primaryKey({ columns: [t.campaignId, t.kind, t.entityId] })]
);

/** A published, immutable snapshot. The compiled campaign JSON lives in Blob storage at blobUrl. */
export const campaignVersion = sqliteTable(
	'campaign_version',
	{
		id: id(),
		campaignId: text('campaign_id')
			.notNull()
			.references(() => campaign.id, { onDelete: 'cascade' }),
		number: integer('number').notNull(),
		blobUrl: text('blob_url').notNull(),
		/** The compiled document, kept here when Blob storage is not configured (dev). */
		document: json<unknown>('document'),
		contentHash: text('content_hash').notNull(),
		schemaVersion: integer('schema_version').notNull(),
		changelog: text('changelog').notNull().default(''),
		publishedAt: now('published_at')
	},
	(t) => [uniqueIndex('campaign_version_number_idx').on(t.campaignId, t.number)]
);

export const asset = sqliteTable(
	'asset',
	{
		id: id(),
		ownerId: owner('owner_id'),
		campaignId: text('campaign_id').references(() => campaign.id, { onDelete: 'set null' }),
		kind: text('kind').$type<AssetKind>().notNull(),
		name: text('name').notNull(),
		blobUrl: text('blob_url').notNull(),
		width: integer('width'),
		height: integer('height'),
		meta: json<Record<string, unknown>>('meta').notNull().default({}),
		bytes: integer('bytes').notNull(),
		createdAt: now('created_at')
	},
	(t) => [index('asset_owner_idx').on(t.ownerId), index('asset_campaign_idx').on(t.campaignId)]
);

/** One playthrough of one published campaign version. */
export const run = sqliteTable(
	'run',
	{
		id: id(),
		userId: owner('user_id'),
		campaignVersionId: text('campaign_version_id').notNull(),
		name: text('name').notNull(),
		seed: integer('seed').notNull(),
		createdAt: now('created_at'),
		lastPlayedAt: now('last_played_at'),
		completedAt: integer('completed_at', { mode: 'timestamp_ms' })
	},
	(t) => [index('run_user_idx').on(t.userId, t.lastPlayedAt)]
);

/** A save slot of a run. `state` is the engine's save envelope ({ game, version, savedAt, state }). */
export const saveSlot = sqliteTable(
	'save_slot',
	{
		runId: text('run_id')
			.notNull()
			.references(() => run.id, { onDelete: 'cascade' }),
		slot: text('slot').$type<SlotId>().notNull(),
		state: json<unknown>('state').notNull(),
		place: text('place').notNull(),
		level: integer('level').notNull(),
		gold: integer('gold').notNull(),
		playSeconds: integer('play_seconds').notNull(),
		partyNames: json<string[]>('party_names').notNull(),
		bytes: integer('bytes').notNull(),
		savedAt: integer('saved_at', { mode: 'timestamp_ms' }).notNull()
	},
	(t) => [primaryKey({ columns: [t.runId, t.slot] })]
);

/** A GM's own AI provider key, encrypted with AES-256-GCM. Only the last 4 characters are kept in clear. */
export const aiCredential = sqliteTable('ai_credential', {
	id: id(),
	userId: owner('user_id'),
	provider: text('provider').$type<'anthropic' | 'openai' | 'google'>().notNull(),
	label: text('label').notNull(),
	ciphertext: text('ciphertext').notNull(),
	iv: text('iv').notNull(),
	keyLast4: text('key_last4').notNull(),
	createdAt: now('created_at'),
	lastUsedAt: integer('last_used_at', { mode: 'timestamp_ms' })
});

/** Audit of AI calls: metadata only, never prompts or keys. Also feeds the rate limit. */
export const aiRequest = sqliteTable(
	'ai_request',
	{
		id: id(),
		userId: owner('user_id'),
		campaignId: text('campaign_id'),
		kind: text('kind').notNull(),
		provider: text('provider').notNull(),
		model: text('model').notNull(),
		inputTokens: integer('input_tokens'),
		outputTokens: integer('output_tokens'),
		status: text('status').notNull(),
		createdAt: now('created_at')
	},
	(t) => [index('ai_request_user_idx').on(t.userId, t.createdAt)]
);

export const report = sqliteTable(
	'report',
	{
		id: id(),
		campaignId: text('campaign_id')
			.notNull()
			.references(() => campaign.id, { onDelete: 'cascade' }),
		reporterId: owner('reporter_id'),
		reason: text('reason').notNull(),
		note: text('note').notNull().default(''),
		status: text('status').$type<'open' | 'actioned' | 'dismissed'>().notNull().default('open'),
		resolvedBy: text('resolved_by'),
		createdAt: now('created_at')
	},
	(t) => [index('report_status_idx').on(t.status)]
);

export const campaignStat = sqliteTable('campaign_stat', {
	campaignId: text('campaign_id')
		.primaryKey()
		.references(() => campaign.id, { onDelete: 'cascade' }),
	plays: integer('plays').notNull().default(0),
	completions: integer('completions').notNull().default(0),
	likes: integer('likes').notNull().default(0)
});

export * from './auth.schema';
