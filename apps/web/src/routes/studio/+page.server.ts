import { fail, redirect } from '@sveltejs/kit';
import { createCampaign, myCampaigns } from '#lib/server/studio.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => ({ campaigns: await myCampaigns(locals.user!.id).then((r) => r.filter((c) => !c.deletedAt)) });

export const actions: Actions = {
	create: async ({ request, locals }) => {
		const f = await request.formData();
		const title = String(f.get('title') ?? '').trim().slice(0, 80);
		if (title.length < 2) return fail(400, { error: 'Give the campaign a name of at least 2 letters.' });
		const from = String(f.get('from') ?? 'blank');
		const id = await createCampaign(locals.user!.id, { title, from: from === 'blank' ? undefined : from });
		redirect(303, `/studio/${id}`);
	}
};
