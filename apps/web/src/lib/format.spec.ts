import { describe, expect, it } from 'vitest';
import { ago, playTime } from './format';

describe('format', () => {
	it('play time is h:mm', () => {
		expect(playTime(0)).toBe('0:00');
		expect(playTime(3725)).toBe('1:02');
	});
	it('ago reads naturally', () => {
		const now = new Date('2026-12-12T12:00:00Z');
		expect(ago(new Date('2026-12-12T11:59:30Z'), now)).toBe('just now');
		expect(ago(new Date('2026-12-12T11:30:00Z'), now)).toBe('30 min ago');
		expect(ago(new Date('2026-12-11T11:00:00Z'), now)).toBe('1 day ago');
		expect(ago(new Date('2026-12-09T12:00:00Z'), now)).toBe('3 days ago');
	});
});
