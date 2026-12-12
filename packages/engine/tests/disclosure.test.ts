import { describe, expect, it } from 'vitest';
import { ALL_FEATURES, canSee, FEATURES, unlocksFor } from '../src/view/disclosure';

describe('progressive disclosure', () => {
  it('hides taught controls only while the player is learning', () => {
    expect(canSee('battle.withdraw', true, [])).toBe(false);
    expect(canSee('battle.withdraw', true, ['battle.withdraw'])).toBe(true);
    expect(canSee('battle.withdraw', false, [])).toBe(true);
    expect(canSee('something.else', true, [])).toBe(true);
  });

  it('unlocks each control once, from the moment it is for', () => {
    expect(unlocksFor('battle:aoo-warned', []).map((f) => f.id)).toEqual(['battle.withdraw', 'battle.avoidAoO']);
    expect(unlocksFor('battle:aoo-warned', ['battle.withdraw']).map((f) => f.id)).toEqual(['battle.avoidAoO']);
    expect(unlocksFor('battle:previewed', [])).toEqual([]);
  });

  it('keeps every coach line short (one glance)', () => {
    for (const f of FEATURES) expect(f.coach.length, f.id).toBeLessThanOrEqual(140);
    expect(new Set(ALL_FEATURES).size).toBe(ALL_FEATURES.length);
  });
});
