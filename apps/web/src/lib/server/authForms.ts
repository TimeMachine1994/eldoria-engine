import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { APIError } from 'better-auth/api';
import { auth, enabledProviders } from '#lib/server/auth.ts';
import { safeNext } from '#lib/routes.ts';

const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim();

/** A plain message from a Better Auth error, or a generic one. Never leaks whether an email exists. */
function message(e: unknown, fallback: string): string {
	if (e instanceof APIError) return e.body?.message ?? fallback;
	console.error(e);
	return fallback;
}

export async function socialSignIn({ request, url }: RequestEvent) {
	const form = await request.formData();
	const provider = text(form, 'provider') as 'google' | 'discord';
	if (!enabledProviders.includes(provider)) return fail(400, { error: 'That sign-in option is not available.' });
	const res = await auth.api.signInSocial({
		body: { provider, callbackURL: safeNext(url.searchParams.get('next')) }
	});
	if (!res.url) return fail(500, { error: 'Could not start sign-in. Try again.' });
	redirect(303, res.url);
}

export async function magicLinkSignIn({ request, url }: RequestEvent) {
	const form = await request.formData();
	const email = text(form, 'email');
	if (!/^\S+@\S+\.\S+$/.test(email)) return fail(400, { email, error: 'Enter an email address like name@example.com.' });
	try {
		await auth.api.signInMagicLink({ body: { email, callbackURL: safeNext(url.searchParams.get('next')) }, headers: request.headers });
	} catch (e) {
		return fail(400, { email, error: message(e, 'Could not send the link. Try again.') });
	}
	return { email, sent: true };
}

export async function passwordSignIn({ request, url }: RequestEvent) {
	const form = await request.formData();
	const email = text(form, 'email');
	const password = String(form.get('password') ?? '');
	if (!email || !password) return fail(400, { email, error: 'Enter your email and password.' });
	try {
		await auth.api.signInEmail({ body: { email, password } });
	} catch (e) {
		return fail(400, { email, error: message(e, 'That email and password do not match.') });
	}
	redirect(303, safeNext(url.searchParams.get('next')));
}

export async function passwordSignUp({ request, url }: RequestEvent) {
	const form = await request.formData();
	const name = text(form, 'name');
	const email = text(form, 'email');
	const password = String(form.get('password') ?? '');
	const errors: Record<string, string> = {};
	if (name.length < 2) errors.name = 'Pick a name of at least 2 letters. Other players see it.';
	if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = 'Enter an email address like name@example.com.';
	if (password.length < 10) errors.password = 'Use at least 10 characters.';
	if (Object.keys(errors).length) return fail(400, { name, email, errors });
	try {
		await auth.api.signUpEmail({ body: { name, email, password } });
	} catch (e) {
		return fail(400, { name, email, errors: { form: message(e, 'Could not create the account. Try again.') } });
	}
	redirect(303, safeNext(url.searchParams.get('next')));
}
