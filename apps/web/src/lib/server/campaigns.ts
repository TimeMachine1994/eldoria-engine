import { ELDORIA } from '@eldoria/content-eldoria';
import { TUTORIAL } from '@eldoria/content-tutorial';
import type { Campaign } from '@eldoria/schema';

/**
 * Campaign documents by version id. Built-in campaigns ship with the app ("builtin:<id>"); published GM campaigns
 * are immutable JSON snapshots in Blob storage (campaign_version.blobUrl), fetched and cached here.
 */
const BUILTIN: Record<string, Campaign> = { 'builtin:eldoria': ELDORIA, 'builtin:tutorial': TUTORIAL };

export const TUTORIAL_VERSION = 'builtin:tutorial';

export const DEFAULT_VERSION = 'builtin:eldoria';

export function builtinCampaigns(): Array<{ versionId: string; campaign: Campaign }> {
	return Object.entries(BUILTIN).map(([versionId, campaign]) => ({ versionId, campaign }));
}

export async function campaignFor(versionId: string): Promise<Campaign | null> {
	return BUILTIN[versionId] ?? null;
}
