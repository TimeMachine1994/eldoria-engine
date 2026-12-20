import { describe, expect, it } from 'vitest';
import { normalizeSettings } from '../src/rpg/save';
import { DEFAULT_SETTINGS } from '../src/rpg/types';

describe('map view setting', () => {
  it('is isometric by default, survives a save, and old or bad saves fall back to isometric', () => {
    expect(DEFAULT_SETTINGS.mapView).toBe('iso');
    expect(normalizeSettings({}).mapView).toBe('iso');
    expect(normalizeSettings({ mapView: 'hex' }).mapView).toBe('iso');
    expect(normalizeSettings({ mapView: 'square' }).mapView).toBe('square');
    expect(normalizeSettings({ leftHand: true }).mapView).toBe('iso');
  });
});
