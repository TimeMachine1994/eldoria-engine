/** PNG and WebP header parsing (no dependencies, no env), so uploads are checked by their bytes. */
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
