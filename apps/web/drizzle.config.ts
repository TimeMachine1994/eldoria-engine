import { defineConfig } from 'drizzle-kit';

const url = process.env.DATABASE_URL ?? 'file:local.db';

export default defineConfig({
	schema: './src/lib/server/db/schema.ts',
	dialect: 'turso',
	dbCredentials: {
		authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
		url
	},
	verbose: true,
	strict: true
});
