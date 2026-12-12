import { ENTITY_KINDS, SINGLETON_KINDS } from '@eldoria/schema';
import { assemble, check, ownedCampaign } from '#lib/server/studio.ts';
import { listKeys, PROVIDERS } from '#lib/server/ai/keys.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ params, locals, depends }) => {
	depends('studio:draft');
	const c = await ownedCampaign(locals.user!.id, params.id);
	const doc = await assemble(c.id);
	const { issues } = check(doc);
	const counts = Object.fromEntries(ENTITY_KINDS.map((k) => [k, ((doc as Record<string, unknown>)[k] as unknown[]).length]));
	return {
		campaign: { id: c.id, title: c.title, visibility: c.visibility, slug: c.slug, latestVersionId: c.latestVersionId },
		counts,
		singletons: SINGLETON_KINDS,
		issues,
		ai: (await listKeys(locals.user!.id)).map((k) => PROVIDERS.find((p) => p.id === k.provider)!).filter(Boolean)
	};
};
