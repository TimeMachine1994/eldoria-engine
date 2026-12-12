import { fail } from '@sveltejs/kit';
import { addKey, listKeys, PROVIDERS, removeKey, type Provider } from '#lib/server/ai/keys.ts';
import { ensureProfile } from '#lib/server/profile.ts';
import { db } from '#lib/server/db/index.ts';
import { profile } from '#lib/server/db/schema.ts';
import { eq } from 'drizzle-orm';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const p = await ensureProfile(locals.user!);
	return { displayName: p.displayName, email: locals.user!.email, keys: await listKeys(locals.user!.id), providers: PROVIDERS };
};

export const actions: Actions = {
	name: async ({ request, locals }) => {
		const name = String((await request.formData()).get('displayName') ?? '').trim().slice(0, 40);
		if (name.length < 2) return fail(400, { nameError: 'At least 2 letters.' });
		await db.update(profile).set({ displayName: name }).where(eq(profile.userId, locals.user!.id));
		return { nameSaved: true };
	},
	addKey: async ({ request, locals }) => {
		const f = await request.formData();
		const provider = String(f.get('provider')) as Provider;
		const key = String(f.get('key') ?? '').trim();
		if (!PROVIDERS.some((p) => p.id === provider)) return fail(400, { keyError: 'Pick a provider.' });
		if (key.length < 16 || /\s/.test(key)) return fail(400, { keyError: 'That does not look like an API key.' });
		try {
			await addKey(locals.user!.id, provider, String(f.get('label') ?? ''), key);
		} catch (e) {
			return fail(500, { keyError: (e as Error).message });
		}
		return { keySaved: true };
	},
	removeKey: async ({ request, locals }) => {
		await removeKey(locals.user!.id, String((await request.formData()).get('id')));
		return { keyRemoved: true };
	}
};
