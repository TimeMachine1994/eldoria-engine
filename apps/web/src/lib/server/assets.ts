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

export interface ImageInfo {
	type: 'png' | 'webp';
	width: number;
	height: number;
}

/** Width and height from a PNG or WebP header, or null for anything else. */
export function imageInfo(b: Uint8Array): ImageInfo | null {
	const u32be = (o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0;
	const u16le = (o: number) => b[o] | (b[o + 1] << 8);
	const u24le = (o: number) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16);
	const ascii = (o: number, n: number) => String.fromCharCode(...b.slice(o, o + n));
	if (b.length > 24 && b[0] === 0x89 && ascii(1, 3) === 'PNG' && ascii(12, 4) === 'IHDR') return { type: 'png', width: u32be(16), height: u32be(20) };
	if (b.length > 30 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP') {
		const chunk = ascii(12, 4);
		if (chunk === 'VP8X') return { type: 'webp', width: u24le(24) + 1, height: u24le(27) + 1 };
		if (chunk === 'VP8 ') return { type: 'webp', width: u16le(26) & 0x3fff, height: u16le(28) & 0x3fff };
		if (chunk === 'VP8L') {
			const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
			return { type: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
		}
	}
	return null;
}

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
