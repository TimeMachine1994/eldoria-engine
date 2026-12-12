import { describe, expect, it } from 'vitest';
import { imageInfo } from './assets';

const png = (w: number, h: number) => {
	const b = new Uint8Array(33);
	b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
	new DataView(b.buffer).setUint32(16, w);
	new DataView(b.buffer).setUint32(20, h);
	return b;
};

describe('imageInfo', () => {
	it('reads PNG and WebP sizes from their headers', () => {
		expect(imageInfo(png(192, 64))).toEqual({ type: 'png', width: 192, height: 64 });
		const webp = new Uint8Array(40);
		webp.set(new TextEncoder().encode('RIFF'), 0);
		webp.set(new TextEncoder().encode('WEBPVP8X'), 8);
		webp.set([127, 0, 0, 63, 0, 0], 24);
		expect(imageInfo(webp)).toEqual({ type: 'webp', width: 128, height: 64 });
	});

	it('refuses anything else, whatever the file name says', () => {
		expect(imageInfo(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
		expect(imageInfo(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBeNull();
	});
});
