import { describe, expect, it } from 'vitest';
import { needsLogin, safeNext } from './routes';

describe('needsLogin', () => {
	it('guards play, studio and settings but not the landing or gallery', () => {
		expect(needsLogin('/play/abc')).toBe(true);
		expect(needsLogin('/studio')).toBe(true);
		expect(needsLogin('/settings/ai')).toBe(true);
		expect(needsLogin('/')).toBe(false);
		expect(needsLogin('/campaigns/eldoria')).toBe(false);
		expect(needsLogin('/playful')).toBe(false);
	});
});

describe('safeNext', () => {
	it('keeps same-site paths and drops everything else', () => {
		expect(safeNext('/play/1?x=2')).toBe('/play/1?x=2');
		expect(safeNext('https://evil.example')).toBe('/home');
		expect(safeNext('//evil.example')).toBe('/home');
		expect(safeNext('/\\evil')).toBe('/home');
		expect(safeNext(null)).toBe('/home');
	});
});
