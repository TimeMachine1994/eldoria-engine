import { desc, eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { run, saveSlot } from '#lib/server/db/schema.ts';
import { TUTORIAL_VERSION } from '#lib/server/campaigns.ts';
import { ensureProfile } from '#lib/server/profile.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const user = locals.user!;
	const profile = await ensureProfile(user);
	const runs = await db.select().from(run).where(eq(run.userId, user.id)).orderBy(desc(run.lastPlayedAt)).limit(8);
	const latest = runs[0]
		? await db.query.saveSlot.findFirst({ where: eq(saveSlot.runId, runs[0].id), orderBy: desc(saveSlot.savedAt) })
		: undefined;
	return {
		displayName: profile.displayName,
		tutorialDone: runs.some((r) => r.campaignVersionId === TUTORIAL_VERSION && !!r.completedAt),
		runs: runs.map((r) => ({ id: r.id, name: r.name, lastPlayedAt: r.lastPlayedAt, completed: !!r.completedAt })),
		continueRun: runs[0]
			? {
					id: runs[0].id,
					name: runs[0].name,
					place: latest?.place ?? 'Start',
					playSeconds: latest?.playSeconds ?? 0,
					partyNames: latest?.partyNames ?? []
				}
			: null
	};
};
