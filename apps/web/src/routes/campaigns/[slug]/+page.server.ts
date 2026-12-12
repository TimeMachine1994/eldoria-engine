import { error, fail, redirect } from '@sveltejs/kit';
import { campaignBySlug, fileReport } from '#lib/server/gallery.ts';
import { createCampaign } from '#lib/server/studio.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const c = await campaignBySlug(params.slug, locals.user?.id);
	if (!c) error(404, 'That campaign does not exist, or it was taken down.');
	return { c };
};

const REASONS = ['offensive', 'stolen', 'broken', 'other'];

export const actions: Actions = {
	fork: async ({ params, locals }) => {
		if (!locals.user) redirect(303, `/login?next=/campaigns/${params.slug}`);
		const c = await campaignBySlug(params.slug, locals.user.id);
		if (!c) error(404, 'Not found.');
		const id = await createCampaign(locals.user.id, { title: `${c.title} (my copy)`, from: c.versionId });
		redirect(303, `/studio/${id}`);
	},
	report: async ({ params, locals, request }) => {
		if (!locals.user) redirect(303, `/login?next=/campaigns/${params.slug}`);
		const c = await campaignBySlug(params.slug, locals.user.id);
		if (!c?.id) return fail(400, { reportError: 'Official campaigns cannot be reported here.' });
		const f = await request.formData();
		const reason = String(f.get('reason'));
		if (!REASONS.includes(reason)) return fail(400, { reportError: 'Pick a reason.' });
		await fileReport(c.id, locals.user.id, reason, String(f.get('note') ?? ''));
		return { reported: true };
	}
};
