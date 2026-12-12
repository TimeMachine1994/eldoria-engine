import { error } from '@sveltejs/kit';
import { openReports, resolveReport } from '#lib/server/gallery.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => ({ reports: await openReports() });

export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (locals.user?.role !== 'admin') error(403, 'Moderators only.');
		const f = await request.formData();
		const action = String(f.get('action'));
		if (action !== 'dismiss' && action !== 'unlist' && action !== 'remove') error(400, 'Unknown action.');
		await resolveReport(String(f.get('id')), locals.user.id, action);
	}
};
