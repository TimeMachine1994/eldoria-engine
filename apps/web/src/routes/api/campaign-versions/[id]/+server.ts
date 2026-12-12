import { error, json } from '@sveltejs/kit';
import { campaignFor, canPlay } from '#lib/server/campaigns.ts';
import type { RequestHandler } from './$types';

/** A campaign document for the player's client: published versions, or the owner's draft (playtest). */
export const GET: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) error(401, 'Sign in first.');
	if (!(await canPlay(params.id, locals.user.id))) error(404, 'That campaign does not exist.');
	const doc = await campaignFor(params.id, locals.user.id);
	if (!doc) error(400, 'This campaign has problems to fix before it can be played.');
	return json(doc, { headers: { 'cache-control': params.id.startsWith('draft:') ? 'no-store' : 'private, max-age=3600' } });
};
