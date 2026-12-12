import { error } from '@sveltejs/kit';
import { readFile } from 'node:fs/promises';
import { UPLOAD_DIR } from '#lib/server/assets.ts';
import type { RequestHandler } from './$types';

/** Dev only: uploads stored on disk when Vercel Blob is not configured. */
export const GET: RequestHandler = async ({ params }) => {
	if (!/^[0-9a-f-]{36}\.(png|webp)$/.test(params.name)) error(404, 'Not found.');
	const bytes = await readFile(new URL(params.name, UPLOAD_DIR)).catch(() => null);
	if (!bytes) error(404, 'Not found.');
	return new Response(bytes, {
		headers: { 'content-type': `image/${params.name.split('.').pop()}`, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' }
	});
};
