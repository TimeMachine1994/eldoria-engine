import { fail, redirect } from '@sveltejs/kit';
import { createRun, type QuickStart } from '#lib/server/runs.ts';
import { DEFAULT_VERSION, campaignFor, canPlay } from '#lib/server/campaigns.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, locals }) => {
	const versionId = url.searchParams.get('campaign') ?? DEFAULT_VERSION;
	const found = (await canPlay(versionId, locals.user!.id)) ? await campaignFor(versionId, locals.user!.id) : null;
	if (!found) redirect(303, '/home');
	return {
		versionId,
		title: found.meta.title,
		blurb: found.meta.blurb,
		modes: found.meta.party.modes,
		tutorial: url.searchParams.get('tutorial') === '1'
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const f = await request.formData();
		const start = String(f.get('start')) as QuickStart;
		if (start !== 'suggested' && start !== 'haterades' && start !== 'custom') return fail(400, { error: 'Pick a party.' });
		let heroes: Array<{ sprite: string; name: string; cls: string }> | undefined;
		if (start === 'custom') {
			try {
				heroes = JSON.parse(String(f.get('heroes') ?? '[]'));
			} catch {
				return fail(400, { error: 'Your heroes could not be read.' });
			}
		}
		const name = String(f.get('name') ?? '').trim().slice(0, 60);
		const id = await createRun(locals.user!.id, {
			versionId: String(f.get('versionId') ?? DEFAULT_VERSION),
			start,
			name,
			tutorial: f.get('tutorial') === 'on',
			heroes
		});
		redirect(303, `/play/${id}`);
	}
};
