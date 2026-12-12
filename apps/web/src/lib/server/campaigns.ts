import { eq } from 'drizzle-orm';
import { ELDORIA } from '@eldoria/content-eldoria';
import { TUTORIAL } from '@eldoria/content-tutorial';
import { migrateCampaign, type Campaign } from '@eldoria/schema';
import { db } from '#lib/server/db/index.ts';
import { campaign, campaignVersion } from '#lib/server/db/schema.ts';

/**
 * Campaign documents by version id:
 * - "builtin:<id>": ships with the app.
 * - "draft:<campaignId>": the GM's working draft, for playtests (owner only).
 * - a campaign_version id: an immutable published snapshot (inline in dev, Blob in production), cached.
 */
const BUILTIN: Record<string, Campaign> = { 'builtin:eldoria': ELDORIA, 'builtin:tutorial': TUTORIAL };

export const DEFAULT_VERSION = 'builtin:eldoria';
export const TUTORIAL_VERSION = 'builtin:tutorial';

export function builtinCampaigns(): Array<{ versionId: string; campaign: Campaign }> {
	return Object.entries(BUILTIN).map(([versionId, campaign]) => ({ versionId, campaign }));
}

const cache = new Map<string, Campaign>();

/** The document for a version id, or null. Drafts need `userId` to be the owner. */
export async function campaignFor(versionId: string, userId?: string): Promise<Campaign | null> {
	if (BUILTIN[versionId]) return BUILTIN[versionId];
	if (versionId.startsWith('draft:')) {
		const id = versionId.slice(6);
		const c = await db.query.campaign.findFirst({ where: eq(campaign.id, id) });
		if (!c || !userId || c.ownerId !== userId) return null;
		const { assemble, check } = await import('#lib/server/studio.ts');
		return check(await assemble(id)).campaign;
	}
	const hit = cache.get(versionId);
	if (hit) return hit;
	const v = await db.query.campaignVersion.findFirst({ where: eq(campaignVersion.id, versionId) });
	if (!v) return null;
	const raw = v.document ?? (await fetch(v.blobUrl).then((r) => (r.ok ? r.json() : null)));
	if (!raw) return null;
	const doc = migrateCampaign(raw);
	cache.set(versionId, doc);
	return doc;
}

/** Can this user play this version? Built-ins and published versions of unlisted/public campaigns: yes. Drafts: the owner. */
export async function canPlay(versionId: string, userId: string): Promise<boolean> {
	if (BUILTIN[versionId]) return true;
	if (versionId.startsWith('draft:')) return !!(await campaignFor(versionId, userId));
	const v = await db.query.campaignVersion.findFirst({ where: eq(campaignVersion.id, versionId) });
	if (!v) return false;
	const c = await db.query.campaign.findFirst({ where: eq(campaign.id, v.campaignId) });
	return !!c && !c.deletedAt && (c.visibility !== 'draft' || c.ownerId === userId);
}
