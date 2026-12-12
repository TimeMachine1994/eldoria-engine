import { entityRows, ownedCampaign } from '#lib/server/studio.ts';
import { bytesUsed, MAX_USER_BYTES } from '#lib/server/assets.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals, depends }) => {
	depends('studio:assets');
	await ownedCampaign(locals.user!.id, params.id);
	const ids = async (k: 'battleMaps' | 'fieldMaps') => (await entityRows(params.id, k)).map((r) => r.entityId).sort();
	return {
		assets: (await entityRows(params.id, 'assets')).map((r) => r.data as { id: string; kind: string; url: string; width?: number; height?: number; meta: Record<string, unknown> }),
		battleMaps: await ids('battleMaps'),
		fieldMaps: await ids('fieldMaps'),
		used: await bytesUsed(locals.user!.id),
		max: MAX_USER_BYTES
	};
};
