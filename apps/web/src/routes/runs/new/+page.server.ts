import { fail, redirect } from '@sveltejs/kit';
import { createRun, type QuickStart } from '#lib/server/runs.ts';
import { DEFAULT_VERSION, builtinCampaigns } from '#lib/server/campaigns.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => {
	const versionId = url.searchParams.get('campaign') ?? DEFAULT_VERSION;
	const found = builtinCampaigns().find((c) => c.versionId === versionId);
	if (!found) redirect(303, '/home');
	return { versionId, title: found.campaign.meta.title, blurb: found.campaign.meta.blurb, tutorial: url.searchParams.get('tutorial') === '1' };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const f = await request.formData();
		const start = String(f.get('start')) as QuickStart;
		if (start !== 'suggested' && start !== 'haterades') return fail(400, { error: 'Pick a party.' });
		const name = String(f.get('name') ?? '').trim().slice(0, 60);
		const id = await createRun(locals.user!.id, {
			versionId: String(f.get('versionId') ?? DEFAULT_VERSION),
			start,
			name,
			tutorial: f.get('tutorial') === 'on'
		});
		redirect(303, `/play/${id}`);
	}
};
