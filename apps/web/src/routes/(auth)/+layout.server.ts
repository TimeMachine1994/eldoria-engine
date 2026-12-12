import { redirect } from '@sveltejs/kit';
import { enabledProviders } from '#lib/server/auth.ts';
import { safeNext } from '#lib/routes.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url }) => {
	if (locals.user) redirect(303, safeNext(url.searchParams.get('next')));
	return { providers: enabledProviders };
};
