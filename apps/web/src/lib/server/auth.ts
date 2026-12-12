import {
	ORIGIN,
	BETTER_AUTH_SECRET,
	GOOGLE_CLIENT_ID,
	GOOGLE_CLIENT_SECRET,
	DISCORD_CLIENT_ID,
	DISCORD_CLIENT_SECRET
} from '$app/env/private';
import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { magicLink } from 'better-auth/plugins/magic-link';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { getRequestEvent } from '$app/server';
import { db } from '#lib/server/db/index.ts';
import { linkMail, sendMail } from '#lib/server/email.ts';

const socialProviders = {
	...(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET ? { google: { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET } } : {}),
	...(DISCORD_CLIENT_ID && DISCORD_CLIENT_SECRET ? { discord: { clientId: DISCORD_CLIENT_ID, clientSecret: DISCORD_CLIENT_SECRET } } : {})
};

/** Social sign-in buttons the login page may show. */
export const enabledProviders = Object.keys(socialProviders) as Array<'google' | 'discord'>;

export const auth = betterAuth({
	appName: 'Eldoria',
	baseURL: ORIGIN,
	secret: BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: 'sqlite' }),
	user: {
		additionalFields: {
			role: { type: 'string', defaultValue: 'player', input: false }
		}
	},
	emailAndPassword: {
		enabled: true,
		minPasswordLength: 10,
		sendResetPassword: async ({ user, url }) =>
			sendMail(linkMail(user.email, 'Reset your Eldoria password', 'Someone asked to reset the password for your Eldoria account.', 'Choose a new password', url))
	},
	socialProviders,
	plugins: [
		magicLink({
			sendMagicLink: async ({ email, url }) =>
				sendMail(linkMail(email, 'Your Eldoria sign-in link', 'Tap the button to sign in to Eldoria. The link works once and expires in 5 minutes.', 'Sign in', url))
		}),
		sveltekitCookies(getRequestEvent) // must stay the last plugin
	]
});

export type Auth = typeof auth;
