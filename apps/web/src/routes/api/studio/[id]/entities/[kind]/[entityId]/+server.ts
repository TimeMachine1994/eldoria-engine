import { error, json } from '@sveltejs/kit';
import { ENTITY_KINDS, type EntityKind } from '@eldoria/schema';
import { deleteEntity, isKind, ownedCampaign, saveEntity } from '#lib/server/studio.ts';
import type { RequestHandler } from './$types';

/** Save one entity of the GM's own draft. Body: { data, revision }. */
export const PUT: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) error(401, 'Sign in first.');
	await ownedCampaign(locals.user.id, params.id);
	if (!isKind(params.kind)) error(404, 'Unknown kind.');
	const body = (await request.json()) as { data: unknown; revision?: number | null };
	const r = await saveEntity(params.id, params.kind, params.entityId, body.data, body.revision ?? null);
	return r.ok ? json(r) : json(r, { status: r.status });
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.user) error(401, 'Sign in first.');
	await ownedCampaign(locals.user.id, params.id);
	if (!(ENTITY_KINDS as readonly string[]).includes(params.kind)) error(400, 'This part cannot be deleted.');
	await deleteEntity(params.id, params.kind as EntityKind, params.entityId);
	return json({ ok: true });
};
