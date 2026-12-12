import type { Campaign } from '@eldoria/schema';

/** The campaign document for a run's version, on the client. Built-ins ship with the app bundle. */
export async function loadCampaign(versionId: string): Promise<Campaign> {
	if (versionId === 'builtin:eldoria') return (await import('@eldoria/content-eldoria')).ELDORIA;
	if (versionId === 'builtin:tutorial') return (await import('@eldoria/content-tutorial')).TUTORIAL;
	const res = await fetch(`/api/campaign-versions/${encodeURIComponent(versionId)}`);
	if (!res.ok) throw new Error('This campaign could not be loaded.');
	const { migrateCampaign } = await import('@eldoria/schema');
	return migrateCampaign(await res.json());
}
