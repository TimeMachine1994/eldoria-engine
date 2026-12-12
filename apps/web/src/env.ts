import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (value: string | undefined) => (value ? value : undefined);

export const variables = defineEnvVars({
	DATABASE_URL: { description: 'Turso/libSQL URL (`libsql://...`), or `file:local.db` in dev.' },
	DATABASE_AUTH_TOKEN: { schema: optional, description: 'Turso auth token. Not needed for a `file:` database.' },
	ORIGIN: { description: 'The app origin, e.g. `http://localhost:5173`.' },
	BETTER_AUTH_SECRET: {
		schema: (value) => {
			if (!value || value.length < 32) throw new Error('BETTER_AUTH_SECRET must be at least 32 characters');
			return value;
		},
		description: 'Signs sessions. 32+ random characters (`openssl rand -base64 32`).'
	},
	GOOGLE_CLIENT_ID: { schema: optional, description: 'Google OAuth client id. Google sign-in is off without it.' },
	GOOGLE_CLIENT_SECRET: { schema: optional, description: 'Google OAuth client secret.' },
	DISCORD_CLIENT_ID: { schema: optional, description: 'Discord OAuth client id. Discord sign-in is off without it.' },
	DISCORD_CLIENT_SECRET: { schema: optional, description: 'Discord OAuth client secret.' },
	RESEND_API_KEY: { schema: optional, description: 'Resend key for magic-link and reset emails. Without it, links are logged to the server console (dev only).' },
	AUTH_EMAIL_FROM: { schema: optional, description: 'Sender for auth emails, e.g. `Eldoria <login@example.com>`.' },
	AI_KEY_ENCRYPTION_SECRET: { schema: optional, description: 'Base64 32-byte key that encrypts GMs\' AI provider keys at rest (AES-256-GCM).' },
	BLOB_READ_WRITE_TOKEN: { schema: optional, description: 'Vercel Blob token for GM asset uploads.' }
});
