import { error } from '@sveltejs/kit';
import { KIND_LABELS, SINGLETON_KINDS } from '@eldoria/schema';
import { entityRow, entityRows, isKind, ownedCampaign } from '#lib/server/studio.ts';
import { templateFor } from '#lib/studio/templates.ts';
import type { PageServerLoad } from './$types';

const pick = <T,>(rows: Array<{ data: unknown }>, f: (d: Record<string, unknown>) => T) => rows.map((r) => f(r.data as Record<string, unknown>));

export const load: PageServerLoad = async ({ params, locals, url }) => {
	await ownedCampaign(locals.user!.id, params.id);
	if (!isKind(params.kind)) error(404, 'There is no such part of a campaign.');
	const isNew = params.entityId === 'new';
	const row = isNew ? null : await entityRow(params.id, params.kind, params.entityId);
	if (!isNew && !row) error(404, 'Not found. It may have been renamed or deleted.');
	const newId = url.searchParams.get('newId') ?? 'new_item';
	const ctx: Record<string, unknown> = {};
	if (params.kind === 'encounters') {
		ctx.maps = pick(await entityRows(params.id, 'battleMaps'), (d) => ({ id: d.id, name: d.name, rows: d.rows }));
		ctx.monsters = pick([...(await entityRows(params.id, 'monsters')), ...(await entityRows(params.id, 'premadeHeroes'))], (d) => ({ id: d.id, name: d.name }));
		ctx.storyMaps = pick(await entityRows(params.id, 'storyMaps'), (d) => d.id as string);
	}
	if (params.kind === 'scripts') {
		const flags = (await entityRow(params.id, 'flags', '_'))?.data as Record<string, { default: unknown }> | undefined;
		const field = (await entityRow(params.id, 'fieldFlags', '_'))?.data as Record<string, { default: unknown }> | undefined;
		ctx.flags = Object.fromEntries(Object.entries({ ...field, ...flags }).map(([k, v]) => [k, v.default]));
	}
	return {
		kind: params.kind,
		label: KIND_LABELS[params.kind],
		entityId: params.entityId,
		singleton: (SINGLETON_KINDS as readonly string[]).includes(params.kind),
		value: row?.data ?? templateFor(params.kind, newId),
		revision: row?.revision ?? null,
		ctx
	};
};
