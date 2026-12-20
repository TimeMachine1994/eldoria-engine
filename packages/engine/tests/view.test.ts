import { afterEach, describe, expect, it } from 'vitest';
import { currentMapView, makeProjection, resolveMapView, setMapViewOverride } from '../src/view/view';

const T = 48;

describe('map projection', () => {
  afterEach(() => setMapViewOverride(null));

  it('given either view, when a point is projected and back, then it is the same point', () => {
    for (const kind of ['square', 'iso'] as const) {
      const p = makeProjection(kind, 16, 12);
      for (let i = 0; i < 200; i++) {
        const X = ((i * 37) % 768) + 0.25, Y = ((i * 53) % 576) + 0.75;
        const w = p.point(X, Y);
        const s = p.unproject(w.x, w.y);
        expect(s.x).toBeCloseTo(X, 9);
        expect(s.y).toBeCloseTo(Y, 9);
      }
    }
  });

  it('given the square view, then positions, depths, bounds and the ground transform are as before', () => {
    const p = makeProjection('square', 16, 12);
    expect(p.center({ x: 3, y: 5 })).toEqual({ x: 3 * T + T / 2, y: 5 * T + T / 2 });
    expect(p.depth({ x: 7, y: 5 })).toBe(15);
    expect(p.depth({ x: 7, y: 5 }, 0.5)).toBe(15.5);
    expect(p.bounds).toEqual({ w: 16 * T, h: 12 * T });
    expect(p.cell).toEqual({ w: T, h: T });
    expect(p.flat).toEqual({ x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 });
    expect(p.pick(100, 50)).toEqual({ x: Math.floor(100 / T), y: Math.floor(50 / T) });
    expect(p.gridOf(3 * T + T / 2 + 4, 5 * T + T / 2 - 4)).toEqual({ x: 3, y: 5 });
  });

  it('given the iso view, when a tap lands anywhere inside a diamond, then it picks that square', () => {
    const p = makeProjection('iso', 16, 12);
    for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) {
      const c = p.center({ x, y });
      // Just inside each of the four corners of the diamond (2T wide, T tall), and the centre.
      for (const [dx, dy] of [[0, 0], [T - 2, 0], [-(T - 2), 0], [0, T / 2 - 1], [0, -(T / 2 - 1)]]) {
        expect(p.pick(c.x + dx, c.y + dy), `${x},${y} +${dx},${dy}`).toEqual({ x, y });
      }
      expect(p.gridOf(c.x + 3, c.y - 2)).toEqual({ x, y });
      // Just past the right corner is the next square east or north.
      const out = p.pick(c.x + T + 1, c.y);
      expect(out.x === x && out.y === y).toBe(false);
    }
  });

  it('given the iso view, then a diamond is 2:1 and grid north is drawn up and to the right', () => {
    const p = makeProjection('iso', 16, 12);
    expect(p.cell).toEqual({ w: 2 * T, h: T });
    const a = p.center({ x: 5, y: 5 }), n = p.center({ x: 5, y: 4 }), e = p.center({ x: 6, y: 5 });
    expect(n.x - a.x).toBe(T);
    expect(n.y - a.y).toBe(-T / 2);
    expect(e.x - a.x).toBe(T);
    expect(e.y - a.y).toBe(T / 2);
  });

  it('given the iso view, then depths stay under the overlays and nearer squares draw in front', () => {
    for (const [cols, rows] of [[16, 12], [10, 8], [40, 30]]) {
      const p = makeProjection('iso', cols, rows);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const d = p.depth({ x, y }, 0.5);
        expect(d).toBeGreaterThanOrEqual(10);
        expect(d).toBeLessThan(30);
        if (x + 1 < cols) expect(p.depth({ x: x + 1, y })).toBeGreaterThan(p.depth({ x, y }));
        if (y + 1 < rows) expect(p.depth({ x, y: y + 1 })).toBeGreaterThan(p.depth({ x, y }));
        expect(p.depth({ x, y }, 0.5)).toBeGreaterThan(p.depth({ x, y }, 0.4));
        expect(p.depth({ x, y }, 0.5)).toBeLessThan(p.depth({ x: x + 1, y }));
      }
    }
  });

  it('given the iso view, then the bounds hold every corner and room for a figure on the back row', () => {
    const p = makeProjection('iso', 16, 12);
    for (const [X, Y] of [[0, 0], [16 * T, 0], [0, 12 * T], [16 * T, 12 * T]]) {
      const c = p.point(X, Y);
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x).toBeLessThanOrEqual(p.bounds.w);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeLessThanOrEqual(p.bounds.h);
    }
    expect(p.point(0, 0).y).toBeGreaterThanOrEqual(T);
  });

  it('given a view rectangle, then rangeCovering includes every square that shows in it', () => {
    for (const kind of ['square', 'iso'] as const) {
      const p = makeProjection(kind, 16, 12);
      const r = { x: -37, y: -61, w: p.bounds.w + 90, h: p.bounds.h + 70 };
      const g = p.rangeCovering(r);
      for (let y = g.y0 - 3; y <= g.y1 + 3; y++) for (let x = g.x0 - 3; x <= g.x1 + 3; x++) {
        const c = p.center({ x, y });
        if (c.x >= r.x && c.x <= r.x + r.w && c.y >= r.y && c.y <= r.y + r.h) {
          expect(x >= g.x0 && x <= g.x1 && y >= g.y0 && y <= g.y1, `${kind} ${x},${y}`).toBe(true);
        }
      }
    }
  });

  it('given the square view, then rangeCovering with one square of padding matches the old field border', () => {
    const p = makeProjection('square', 20, 14);
    const r = { x: -10, y: -100, w: 20 * T + 30, h: 14 * T + 150 };
    const sq = (px: number) => Math.max(0, Math.ceil(px / T)) + 1;
    expect(p.rangeCovering(r, 1)).toEqual({ x0: -sq(-r.x), y0: -sq(-r.y), x1: 20 + sq(r.x + r.w - 20 * T) - 1, y1: 14 + sq(r.y + r.h - 14 * T) - 1 });
  });

  it('given ?view= and a setting, then the parameter wins and a bad value falls back', () => {
    expect(resolveMapView('square', 'iso')).toBe('square');
    expect(resolveMapView('iso', 'square')).toBe('iso');
    expect(resolveMapView('flat', 'square')).toBe('square');
    expect(resolveMapView(null, undefined)).toBe('iso');
    setMapViewOverride('square');
    expect(currentMapView('iso')).toBe('square');
    setMapViewOverride('nonsense');
    expect(currentMapView('square')).toBe('square');
    expect(currentMapView(undefined)).toBe('iso');
  });
});
