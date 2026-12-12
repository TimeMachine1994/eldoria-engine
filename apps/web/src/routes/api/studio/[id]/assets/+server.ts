import { error, json } from '@sveltejs/kit';
import { bytesUsed, imageInfo, MAX_FILE_BYTES, MAX_USER_BYTES, storeImage } from '#lib/server/assets.ts';
import { entityRow, ownedCampaign, saveEntity } from '#lib/server/studio.ts';
import type { RequestHandler } from './$types';

const FACINGS = ['down', 'up', 'left', 'right'];

/**
 * Upload one image for a campaign and add it to the campaign's assets.
 * Form fields: file, kind (sprite | portrait | painting), id, and per kind:
 *  sprite: frameW, frameH (frames in one row: down, up, left, right; only down is needed)
 *  portrait: figure (the sprite or figure id it belongs to)
 *  painting: map, mapKind (battle | field): the painting is laid over that map, which must match its shape.
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) error(401, 'Sign in first.');
	const c = await ownedCampaign(locals.user.id, params.id);
	const f = await request.formData();
	const file = f.get('file');
	if (!(file instanceof File)) error(400, 'Pick an image file.');
	if (file.size > MAX_FILE_BYTES) error(413, 'Images can be at most 5 MB.');
	if ((await bytesUsed(locals.user.id)) + file.size > MAX_USER_BYTES) error(413, 'You have used your 200 MB of art space. Delete unused art first.');
	const bytes = new Uint8Array(await file.arrayBuffer());
	const info = imageInfo(bytes);
	if (!info) error(400, 'Only PNG and WebP images work.');
	if (info.width > 4096 || info.height > 4096) error(400, 'Images can be at most 4096 px on a side.');
	const kind = String(f.get('kind'));
	const id = String(f.get('id') ?? '').trim();
	if (!/^[a-z0-9][a-z0-9_.-]*$/i.test(id)) error(400, 'Give the art an id: letters, digits, _ . or -.');
	let meta: Record<string, unknown> = {};
	if (kind === 'sprite') {
		const fw = Number(f.get('frameW')) || info.height;
		const fh = Number(f.get('frameH')) || info.height;
		if (info.width % fw || info.height < fh) error(400, `The sheet is ${info.width} × ${info.height}; frames of ${fw} × ${fh} do not fit it evenly.`);
		const n = Math.min(4, info.width / fw);
		meta = {
			frameW: fw,
			frameH: fh,
			atlas: {
				frames: Object.fromEntries(FACINGS.slice(0, n).map((name, i) => [name, { frame: { x: i * fw, y: 0, w: fw, h: fh } }])),
				meta: { image: `${id}.${info.type}`, size: { w: info.width, h: info.height }, scale: '1' }
			}
		};
	} else if (kind === 'portrait') {
		meta = { figure: String(f.get('figure') || id) };
	} else if (kind === 'painting') {
		const mapKind = f.get('mapKind') === 'field' ? 'field' : 'battle';
		const map = String(f.get('map') ?? '');
		const row = await entityRow(c.id, mapKind === 'field' ? 'fieldMaps' : 'battleMaps', map);
		if (!row) error(400, `There is no ${mapKind} map "${map}".`);
		const rows = mapKind === 'field' ? (row.data as { tiles: string[] }).tiles : (row.data as { rows: string[] }).rows;
		const ratio = info.width / info.height / (rows[0].length / rows.length);
		if (Math.abs(ratio - 1) > 0.02) error(400, `The painting must have the map's shape (${rows[0].length} × ${rows.length} squares).`);
		meta = { mapKind, map, rows };
	} else error(400, 'Pick what the art is for.');
	const url = await storeImage(locals.user.id, c.id, kind as 'sprite', file.name.slice(0, 120), bytes, info);
	const existing = await entityRow(c.id, 'assets', id);
	const r = await saveEntity(c.id, 'assets', existing ? id : 'new', { id, kind, url, width: info.width, height: info.height, meta }, existing?.revision ?? null);
	if (!r.ok) error(r.status, r.message);
	return json({ ok: true, id, url });
};
