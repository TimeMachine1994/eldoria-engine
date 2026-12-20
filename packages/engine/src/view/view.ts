/**
 * Map projection: where a square of the rules grid is drawn. No Phaser here, so the tests can check it.
 *
 * - square: today's flat board, one square TILE px each way. The identity: positions and depths are as before.
 * - iso: a 2:1 diamond board, a square 2*TILE wide and TILE tall. Grid north (y - 1) is up and to the right.
 *
 * Ground (tiles, the painting, the grid, highlights) is drawn in square space inside a FlatLayer whose transform is
 * `flat`; upright things (figures, labels, floaters) are placed at `center(p)` with depth `depth(p)`.
 */
import type { Pos } from '../rules/grid';
import { TILE } from './layout';

export type MapView = 'iso' | 'square';

export interface Pt {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Projection {
  readonly kind: MapView;
  /** The size of a square in square space. */
  readonly tile: number;
  readonly cols: number;
  readonly rows: number;
  /** World px of a point in square space (square px, 0..cols*tile). */
  point(X: number, Y: number): Pt;
  /** World px of a square's centre. */
  center(p: Pos): Pt;
  /** Square-space px of a world point (the inverse of point). */
  unproject(wx: number, wy: number): Pt;
  /** The square under a world point; it may be out of bounds. */
  pick(wx: number, wy: number): Pos;
  /** The square whose centre is nearest a world point. */
  gridOf(wx: number, wy: number): Pos;
  /** World size of the whole map, with headroom above the back row in iso. */
  readonly bounds: { w: number; h: number };
  /** How big one square looks in world px. */
  readonly cell: { w: number; h: number };
  /** Draw depth of an upright object on square p. Square: 10 + y + bias, as before. Iso: within [10, 30). */
  depth(p: Pos, bias?: number): number;
  /** Transform of the ground layers: scale applied after rotation (FlatLayer nests two containers). */
  readonly flat: { x: number; y: number; scaleX: number; scaleY: number; rotation: number };
  /** Grid range (inclusive) whose squares cover a world rectangle, padded by `pad` squares. */
  rangeCovering(r: Rect, pad?: number): { x0: number; y0: number; x1: number; y1: number };
}

export function makeProjection(kind: MapView, cols: number, rows: number, tile = TILE): Projection {
  const T = tile;
  const iso = kind === 'iso';
  const ox = iso ? rows * T : 0;
  const oy = iso ? T : 0;
  const point = (X: number, Y: number): Pt => (iso ? { x: ox + X - Y, y: oy + (X + Y) / 2 } : { x: X, y: Y });
  const unproject = (wx: number, wy: number): Pt => {
    if (!iso) return { x: wx, y: wy };
    const a = wx - ox, b = 2 * (wy - oy);
    return { x: (a + b) / 2, y: (b - a) / 2 };
  };
  const step = 20 / Math.max(1, cols + rows);
  return {
    kind,
    tile: T,
    cols,
    rows,
    point,
    center: (p) => point((p.x + 0.5) * T, (p.y + 0.5) * T),
    unproject,
    pick: (wx, wy) => {
      const s = unproject(wx, wy);
      return { x: Math.floor(s.x / T) + 0, y: Math.floor(s.y / T) + 0 };
    },
    gridOf: (wx, wy) => {
      const s = unproject(wx, wy);
      return { x: Math.round((s.x - T / 2) / T) + 0, y: Math.round((s.y - T / 2) / T) + 0 };
    },
    bounds: iso ? { w: (cols + rows) * T, h: ((cols + rows) * T) / 2 + oy } : { w: cols * T, h: rows * T },
    cell: iso ? { w: 2 * T, h: T } : { w: T, h: T },
    depth: (p, bias = 0) => (iso ? 10 + (p.x + p.y + bias) * step : 10 + p.y + bias),
    flat: iso ? { x: ox, y: oy, scaleX: Math.SQRT2, scaleY: Math.SQRT1_2, rotation: Math.PI / 4 } : { x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0 },
    rangeCovering: (r, pad = 0) => {
      const cs = [unproject(r.x, r.y), unproject(r.x + r.w, r.y), unproject(r.x, r.y + r.h), unproject(r.x + r.w, r.y + r.h)];
      const xs = cs.map((c) => c.x / T), ys = cs.map((c) => c.y / T);
      return {
        x0: Math.floor(Math.min(...xs)) - pad, y0: Math.floor(Math.min(...ys)) - pad,
        x1: Math.ceil(Math.max(...xs)) - 1 + pad, y1: Math.ceil(Math.max(...ys)) - 1 + pad,
      };
    },
  };
}

const isView = (v: unknown): v is MapView => v === 'iso' || v === 'square';

/** ?view= beats the setting; anything else falls back to the setting, then to iso. */
export function resolveMapView(param: string | null, setting: MapView | undefined): MapView {
  return isView(param) ? param : isView(setting) ? setting : 'iso';
}

let override: MapView | null = null;

/** main.ts passes ?view= here once; a bad or missing value clears the override. */
export function setMapViewOverride(v: string | null): void {
  override = isView(v) ? v : null;
}

/** The view a scene should draw with: the ?view= override, else the setting, else iso. */
export function currentMapView(setting: MapView | undefined): MapView {
  return resolveMapView(override, setting);
}
