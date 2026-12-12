/**
 * AES-256-GCM for secrets at rest (GMs' AI provider keys). The key is 32 random bytes, base64
 * (AI_KEY_ENCRYPTION_SECRET). Every value gets its own random 12-byte IV. Decrypted values never leave the server.
 */
const b64 = (b: ArrayBuffer | Uint8Array) => Buffer.from(b instanceof Uint8Array ? b : new Uint8Array(b)).toString('base64');
const unb64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64'));

export function makeCipher(secret: string | undefined) {
	let keyPromise: Promise<CryptoKey> | null = null;
	const key = () => {
		if (!secret) throw new Error('AI_KEY_ENCRYPTION_SECRET is not set, so AI keys cannot be stored.');
		const raw = unb64(secret);
		if (raw.length !== 32) throw new Error('AI_KEY_ENCRYPTION_SECRET must be 32 bytes, base64 (openssl rand -base64 32).');
		keyPromise ??= crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
		return keyPromise;
	};
	return {
		async encrypt(plain: string): Promise<{ ciphertext: string; iv: string }> {
			const iv = crypto.getRandomValues(new Uint8Array(12));
			const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(plain));
			return { ciphertext: b64(ct), iv: b64(iv) };
		},
		async decrypt(ciphertext: string, iv: string): Promise<string> {
			const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await key(), unb64(ciphertext));
			return new TextDecoder().decode(pt);
		}
	};
}
