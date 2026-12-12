import { fail, redirect } from '@sveltejs/kit';
import { createRun } from '#lib/server/runs.ts';
import { entityRow, entityRows, ownedCampaign, publish, softDelete, versionsOf } from '#lib/server/studio.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals }) => {
	await ownedCampaign(locals.user!.id, params.id);
	const meta = await entityRow(params.id, 'meta', '_');
	const maps = (await entityRows(params.id, 'fieldMaps')).map((r) => r.data as { id: string; title: string; spawns: Array<{ id: string }> });
	return {
		meta: meta ? { data: meta.data, revision: meta.revision } : null,
		maps: maps.map((m) => ({ id: m.id, title: m.title, spawns: m.spawns.map((s) => s.id) })),
		versions: await versionsOf(params.id)
	};
};

export const actions: Actions = {
	playtest: async ({ params, locals }) => {
		const c = await ownedCampaign(locals.user!.id, params.id);
		const meta = (await entityRow(c.id, 'meta', '_'))?.data as { party?: { modes?: string[] } } | undefined;
		const id = await createRun(locals.user!.id, {
			versionId: `draft:${c.id}`,
			start: meta?.party?.modes?.includes('custom') ? 'suggested' : 'haterades',
			name: `Playtest: ${c.title}`,
			tutorial: false
		});
		redirect(303, `/play/${id}`);
	},
	publish: async ({ params, locals, request }) => {
		await ownedCampaign(locals.user!.id, params.id);
		const f = await request.formData();
		const visibility = f.get('visibility') === 'public' ? 'public' : 'unlisted';
		const r = await publish(params.id, { changelog: String(f.get('changelog') ?? '').slice(0, 500), visibility });
		if (!r.ok) return fail(400, { publishError: `Fix ${r.issues.length} problem${r.issues.length === 1 ? '' : 's'} first.` });
		return { published: r.version.number };
	},
	delete: async ({ params, locals }) => {
		await ownedCampaign(locals.user!.id, params.id);
		await softDelete(params.id);
		redirect(303, '/studio');
	}
};
