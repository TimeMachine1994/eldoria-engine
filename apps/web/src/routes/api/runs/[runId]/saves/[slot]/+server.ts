import { error, json } from '@sveltejs/kit';
import { ownedRun, parseSaveBody, SLOT_IDS, writeSave } from '#lib/server/runs.ts';
import type { SlotId } from '#lib/server/db/schema.ts';
import type { RequestHandler } from './$types';

/** Write a save slot of the user's own run. The body is the engine's save envelope. */
export const PUT: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) error(401, 'Sign in to save.');
	if (!SLOT_IDS.includes(params.slot as SlotId)) error(404, 'No such slot.');
	await ownedRun(locals.user.id, params.runId);
	const state = parseSaveBody(await request.json());
	return json(await writeSave(params.runId, params.slot as SlotId, state));
};
