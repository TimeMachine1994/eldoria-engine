import type { Handle } from '@sveltejs/kit/hooks';
import { redirect } from '@sveltejs/kit';
import { sequence } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import { auth } from '#lib/server/auth.ts';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { needsLogin } from '#lib/routes.ts';

const handleAuth: Handle = async ({ event, resolve }) => {
	const session = await auth.api.getSession({ headers: event.request.headers });
	if (session) {
		event.locals.session = session.session;
		event.locals.user = session.user as App.Locals['user'];
	}
	return svelteKitHandler({ event, resolve, auth, building });
};

/** Accounts are required to play or build (decision: no guest play). */
const guard: Handle = async ({ event, resolve }) => {
	if (!event.locals.user && needsLogin(event.url.pathname)) {
		redirect(303, `/login?next=${encodeURIComponent(event.url.pathname + event.url.search)}`);
	}
	return resolve(event);
};

export const handle: Handle = sequence(handleAuth, guard);
