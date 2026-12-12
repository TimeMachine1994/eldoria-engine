import { error, redirect } from '@sveltejs/kit';
import { SINGLETON_KINDS, KIND_LABELS } from '@eldoria/schema';
import { entityRows, isKind, ownedCampaign } from '#lib/server/studio.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	await ownedCampaign(locals.user!.id, params.id);
	if (!isKind(params.kind)) error(404, 'There is no such part of a campaign.');
	if ((SINGLETON_KINDS as readonly string[]).includes(params.kind)) redirect(303, `/studio/${params.id}/${params.kind}/_`);
	const rows = await entityRows(params.id, params.kind);
	return {
		kind: params.kind,
		label: KIND_LABELS[params.kind],
		items: rows
			.map((r) => ({ id: r.entityId, label: String((r.data as Record<string, unknown>).title ?? (r.data as Record<string, unknown>).name ?? r.entityId) }))
			.sort((a, b) => a.label.localeCompare(b.label))
	};
};
