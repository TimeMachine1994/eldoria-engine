import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { profile } from '#lib/server/db/schema.ts';

/** The user's profile, created on first use. */
export async function ensureProfile(user: { id: string; name: string }) {
	const found = await db.query.profile.findFirst({ where: eq(profile.userId, user.id) });
	if (found) return found;
	const [created] = await db
		.insert(profile)
		.values({ userId: user.id, displayName: user.name })
		.onConflictDoNothing()
		.returning();
	return created ?? (await db.query.profile.findFirst({ where: eq(profile.userId, user.id) }))!;
}
