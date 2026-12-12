import { error } from '@sveltejs/kit';
import { latestSave, ownedRun, slotsOf } from '#lib/server/runs.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	const r = await ownedRun(locals.user!.id, params.runId);
	const save = await latestSave(r.id);
	if (!save) error(410, 'This run has no readable save.');
	return { run: { id: r.id, name: r.name, versionId: r.campaignVersionId }, state: save.state, slots: await slotsOf(r.id) };
};
