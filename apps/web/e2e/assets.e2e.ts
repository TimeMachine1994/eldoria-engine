import { deflateSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

/** A 96 x 64 PNG: two 48 x 64 frames (a red and a blue block). */
function sheet(): Buffer {
	const w = 96,
		h = 64;
	const raw = Buffer.alloc((w * 4 + 1) * h);
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const o = y * (w * 4 + 1) + 1 + x * 4;
			if (x % 48 >= 12 && x % 48 < 36 && y >= 8 && y < 60) raw.set(x < 48 ? [200, 60, 60, 255] : [60, 60, 200, 255], o);
		}
	const crcTable = Array.from({ length: 256 }, (_, n) => {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		return c >>> 0;
	});
	const crc = (b: Buffer) => {
		let c = 0xffffffff;
		for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8);
		return (c ^ 0xffffffff) >>> 0;
	};
	const chunk = (t: string, d: Buffer) => {
		const len = Buffer.alloc(4);
		len.writeUInt32BE(d.length);
		const td = Buffer.concat([Buffer.from(t), d]);
		const c = Buffer.alloc(4);
		c.writeUInt32BE(crc(td));
		return Buffer.concat([len, td, c]);
	};
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(w, 0);
	ihdr.writeUInt32BE(h, 4);
	ihdr.set([8, 6, 0, 0, 0], 8);
	return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

test('a GM uploads a sprite sheet and gives it to a person', async ({ page }) => {
	test.skip(test.info().project.name === 'phone', 'The studio is for tablets and computers.');
	test.setTimeout(90_000);
	await page.goto('/signup', { waitUntil: 'networkidle' });
	await page.getByLabel('Name').fill('Artist');
	await page.getByLabel('Email').fill(`art${Date.now()}@example.com`);
	await page.getByLabel('Password').fill('supersecret1');
	await page.getByRole('button', { name: 'Create account' }).click();
	await page.waitForURL('**/home');
	await page.goto('/studio', { waitUntil: 'networkidle' });
	await page.getByLabel('Name').fill('Art test');
	await page.getByText('The drill yard').click();
	await page.getByRole('button', { name: 'Create' }).click();
	await page.waitForURL(/studio\/[0-9a-f-]+$/, { waitUntil: 'networkidle' });
	const base = page.url();

	await page.goto(`${base}/assets`, { waitUntil: 'networkidle' });
	await page.setInputFiles('input[type=file]', { name: 'knight.png', mimeType: 'image/png', buffer: sheet() });
	await page.getByRole('textbox', { name: 'Id', exact: true }).fill('knight');
	await page.getByLabel('Frame width').fill('48');
	await page.getByLabel('Frame height').fill('64');
	await page.getByRole('button', { name: 'Upload' }).click();
	await expect(page.getByText('Added knight.')).toBeVisible();

	// A fake image is refused by its bytes, whatever its name.
	await page.setInputFiles('input[type=file]', { name: 'evil.png', mimeType: 'image/png', buffer: Buffer.from('<svg onload="alert(1)"/>') });
	await page.getByRole('textbox', { name: 'Id', exact: true }).fill('evil');
	await page.getByRole('button', { name: 'Upload' }).click();
	await expect(page.getByText('Only PNG and WebP images work.')).toBeVisible();

	await page.goto(`${base}/npcs/brask`, { waitUntil: 'networkidle' });
	const json = page.locator('textarea');
	const data = JSON.parse(await json.inputValue());
	data.look.sprite = 'knight';
	await json.fill(JSON.stringify(data, null, 2));
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByText('Saved.')).toBeVisible();
	await page.goto(base, { waitUntil: 'networkidle' });
	await expect(page.getByText('No problems')).toBeVisible();
});
