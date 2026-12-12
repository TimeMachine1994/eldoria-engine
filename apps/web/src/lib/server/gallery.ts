import { and, desc, eq, isNull, isNotNull, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { campaign, campaignStat, campaignVersion, report, run, user } from '#lib/server/db/schema.ts';
import { builtinCampaigns } from '#lib/server/campaigns.ts';

export interface GalleryItem {
	slug: string;
	title: string;
	blurb: string;
	author: string;
	versionId: string;
	plays: number;
	builtin: boolean;
}

/** Built-in campaigns first, then public ones by plays (social proof), then newest. */
export async function gallery(q = ''): Promise<GalleryItem[]> {
	const builtins: GalleryItem[] = builtinCampaigns().map(({ versionId, campaign: c }) => ({
		slug: versionId.replace('builtin:', ''),
		title: c.meta.title,
		blurb: c.meta.blurb,
		author: c.meta.author || 'Eldoria',
		versionId,
		plays: 0,
		builtin: true
	}));
	const rows = await db
		.select({ slug: campaign.slug, title: campaign.title, blurb: campaign.blurb, author: user.name, versionId: campaign.latestVersionId, plays: campaignStat.plays })
		.from(campaign)
		.innerJoin(user, eq(user.id, campaign.ownerId))
		.leftJoin(campaignStat, eq(campaignStat.campaignId, campaign.id))
		.where(and(eq(campaign.visibility, 'public'), isNull(campaign.deletedAt), isNotNull(campaign.latestVersionId)))
		.orderBy(desc(sql`coalesce(${campaignStat.plays}, 0)`), desc(campaign.updatedAt))
		.limit(60);
	const all = [...builtins, ...rows.map((r) => ({ ...r, versionId: r.versionId!, plays: r.plays ?? 0, builtin: false }))];
	const needle = q.trim().toLowerCase();
	return needle ? all.filter((c) => `${c.title} ${c.blurb} ${c.author}`.toLowerCase().includes(needle)) : all;
}

/** A campaign page by slug: built-ins by id, others when unlisted or public (or the owner's). */
export async function campaignBySlug(slug: string, userId?: string) {
	const b = builtinCampaigns().find((x) => x.versionId === `builtin:${slug}`);
	if (b) return { slug, id: null, title: b.campaign.meta.title, blurb: b.campaign.meta.blurb, author: b.campaign.meta.author || 'Eldoria', versionId: b.versionId, visibility: 'public' as const, versions: 1, mine: false };
	const c = await db.query.campaign.findFirst({ where: eq(campaign.slug, slug) });
	if (!c || c.deletedAt || !c.latestVersionId) return null;
	if (c.visibility === 'draft' && c.ownerId !== userId) return null;
	const owner = await db.query.user.findFirst({ where: eq(user.id, c.ownerId) });
	const [{ n }] = await db.select({ n: sql<number>`count(*)` }).from(campaignVersion).where(eq(campaignVersion.campaignId, c.id));
	return { slug, id: c.id, title: c.title, blurb: c.blurb, author: owner?.name ?? 'A GM', versionId: c.latestVersionId, visibility: c.visibility, versions: Number(n), mine: c.ownerId === userId };
}

/** Count a play when a run starts on a published version. */
export async function countPlay(versionId: string) {
	const v = await db.query.campaignVersion.findFirst({ where: eq(campaignVersion.id, versionId) });
	if (!v) return;
	await db
		.insert(campaignStat)
		.values({ campaignId: v.campaignId, plays: 1 })
		.onConflictDoUpdate({ target: campaignStat.campaignId, set: { plays: sql`${campaignStat.plays} + 1` } });
}

export async function fileReport(campaignId: string, reporterId: string, reason: string, note: string) {
	await db.insert(report).values({ campaignId, reporterId, reason, note: note.slice(0, 1000) });
}

export async function openReports() {
	return db
		.select({ id: report.id, reason: report.reason, note: report.note, createdAt: report.createdAt, campaignId: campaign.id, title: campaign.title, slug: campaign.slug, visibility: campaign.visibility })
		.from(report)
		.innerJoin(campaign, eq(campaign.id, report.campaignId))
		.where(eq(report.status, 'open'))
		.orderBy(desc(report.createdAt));
}

/** Resolve a report. "unlist" takes the campaign out of the gallery (links keep working); "remove" stops all play. */
export async function resolveReport(id: string, adminId: string, action: 'dismiss' | 'unlist' | 'remove') {
	const r = await db.query.report.findFirst({ where: eq(report.id, id) });
	if (!r) return;
	if (action === 'unlist') await db.update(campaign).set({ visibility: 'unlisted' }).where(eq(campaign.id, r.campaignId));
	if (action === 'remove') await db.update(campaign).set({ visibility: 'draft', deletedAt: new Date() }).where(eq(campaign.id, r.campaignId));
	await db
		.update(report)
		.set({ status: action === 'dismiss' ? 'dismissed' : 'actioned', resolvedBy: adminId })
		.where(eq(report.campaignId, r.campaignId));
}

export { run };
