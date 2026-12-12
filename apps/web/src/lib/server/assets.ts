/**
 * GM art uploads. Only PNG and WebP, checked by their bytes (not the file name), at most 5 MB each and 200 MB per
 * GM. Files go to Vercel Blob in production; without a Blob token (dev) they go to apps/web/.uploads and are served
 * by /api/uploads/[name].
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { eq, sum } from 'drizzle-orm';
import { put } from '@vercel/blob';
import { BLOB_READ_WRITE_TOKEN } from '$app/env/private';
import { db } from '#lib/server/db/index.ts';
import { asset } from '#lib/server/db/schema.ts';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_USER_BYTES = 200 * 1024 * 1024;
export const UPLOAD_DIR = new URL('../../../.uploads/', import.meta.url);

export { imageInfo, type ImageInfo } from '#lib/server/image.ts';
import type { ImageInfo } from '#lib/server/image.ts';

export async function bytesUsed(ownerId: string): Promise<number> {
	const [r] = await db.select({ n: sum(asset.bytes) }).from(asset).where(eq(asset.ownerId, ownerId));
	return Number(r?.n ?? 0);
}

/** Store the bytes and record the asset. Returns its public URL. */
export async function storeImage(ownerId: string, campaignId: string, kind: 'sprite' | 'portrait' | 'painting' | 'cover', name: string, bytes: Uint8Array, info: ImageInfo) {
	const file = `${crypto.randomUUID()}.${info.type}`;
	let url: string;
	if (BLOB_READ_WRITE_TOKEN) {
		const res = await put(`assets/${ownerId}/${file}`, Buffer.from(bytes), { access: 'public', contentType: `image/${info.type}`, token: BLOB_READ_WRITE_TOKEN });
		url = res.url;
	} else {
		await mkdir(UPLOAD_DIR, { recursive: true });
		await writeFile(new URL(file, UPLOAD_DIR), bytes);
		url = `/api/uploads/${file}`;
	}
	await db.insert(asset).values({ ownerId, campaignId, kind, name, blobUrl: url, width: info.width, height: info.height, bytes: bytes.length });
	return url;
}
