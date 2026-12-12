import { describe, expect, it } from 'vitest';
import { makeCipher } from './crypto';

const secret = Buffer.from(Array.from({ length: 32 }, (_, i) => i)).toString('base64');

describe('secret storage', () => {
	it('round-trips, never stores the plain key, and uses a fresh IV every time', async () => {
		const c = makeCipher(secret);
		const a = await c.encrypt('sk-ant-supersecret-1234');
		const b = await c.encrypt('sk-ant-supersecret-1234');
		expect(a.ciphertext).not.toContain('supersecret');
		expect(a.iv).not.toBe(b.iv);
		expect(await c.decrypt(a.ciphertext, a.iv)).toBe('sk-ant-supersecret-1234');
	});

	it('fails on tampering and on a wrong or missing secret', async () => {
		const c = makeCipher(secret);
		const a = await c.encrypt('key');
		const bad = Buffer.from(a.ciphertext, 'base64');
		bad[0] ^= 1;
		await expect(c.decrypt(bad.toString('base64'), a.iv)).rejects.toThrow();
		await expect(makeCipher(Buffer.alloc(32, 9).toString('base64')).decrypt(a.ciphertext, a.iv)).rejects.toThrow();
		await expect(makeCipher(undefined).encrypt('x')).rejects.toThrow(/not set/);
		await expect(makeCipher('c2hvcnQ=').encrypt('x')).rejects.toThrow(/32 bytes/);
	});
});
