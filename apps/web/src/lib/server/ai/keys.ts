import { and, eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { aiCredential } from '#lib/server/db/schema.ts';
import { AI_KEY_ENCRYPTION_SECRET } from '$app/env/private';
import { makeCipher } from '#lib/server/crypto.ts';

const { encrypt, decrypt } = makeCipher(AI_KEY_ENCRYPTION_SECRET);

export type Provider = 'anthropic' | 'openai' | 'google';
export const PROVIDERS: Array<{ id: Provider; name: string; defaultModel: string; keyHint: string }> = [
	{ id: 'anthropic', name: 'Anthropic (Claude)', defaultModel: 'claude-sonnet-4-5', keyHint: 'sk-ant-…' },
	{ id: 'openai', name: 'OpenAI', defaultModel: 'gpt-5-mini', keyHint: 'sk-…' },
	{ id: 'google', name: 'Google (Gemini)', defaultModel: 'gemini-2.5-flash', keyHint: 'AIza…' }
];

/** The GM's saved keys, without the secret: provider, label and the last 4 characters. */
export async function listKeys(userId: string) {
	return db
		.select({ id: aiCredential.id, provider: aiCredential.provider, label: aiCredential.label, keyLast4: aiCredential.keyLast4, lastUsedAt: aiCredential.lastUsedAt })
		.from(aiCredential)
		.where(eq(aiCredential.userId, userId));
}

export async function addKey(userId: string, provider: Provider, label: string, apiKey: string) {
	const { ciphertext, iv } = await encrypt(apiKey);
	await db.delete(aiCredential).where(and(eq(aiCredential.userId, userId), eq(aiCredential.provider, provider)));
	await db.insert(aiCredential).values({ userId, provider, label: label || provider, ciphertext, iv, keyLast4: apiKey.slice(-4) });
}

export async function removeKey(userId: string, id: string) {
	await db.delete(aiCredential).where(and(eq(aiCredential.userId, userId), eq(aiCredential.id, id)));
}

/** The decrypted key for a provider (server only), or null. */
export async function keyFor(userId: string, provider: Provider): Promise<string | null> {
	const row = await db.query.aiCredential.findFirst({ where: and(eq(aiCredential.userId, userId), eq(aiCredential.provider, provider)) });
	if (!row) return null;
	await db.update(aiCredential).set({ lastUsedAt: new Date() }).where(eq(aiCredential.id, row.id));
	return decrypt(row.ciphertext, row.iv);
}
