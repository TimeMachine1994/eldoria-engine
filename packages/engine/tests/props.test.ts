import { describe, expect, it } from 'vitest';
import { faceMask, figureRect, occluders, propFor, propRect, type PropSpec } from '../src/view/props';
import { makeProjection } from '../src/view/view';

const T = 48;
const BATTLE = ['wall', 'woodwall', 'doorClosed', 'doorOpen', 'forest', 'grave', 'rubble'];
const FIELD = ['wall', 'building', 'door', 'tree', 'shrub'];

/** A map from text rows: one character a square, keyed to terrain ids. */
const grid = (rows: string[], key: Record<string, string>, kind: 'battle' | 'field' = 'battle') => (x: number, y: number): PropSpec | null =>
  propFor(kind, key[rows[y]?.[x] ?? ''] ?? null);

describe('standing props', () => {
  it('given each listed terrain, then it has a prop; flat ground and unknown terrain have none', () => {
    for (const t of BATTLE) expect(propFor('battle', t), t).not.toBeNull();
    for (const t of FIELD) expect(propFor('field', t), t).not.toBeNull();
    for (const t of ['grass', 'road', 'water', 'bridge', 'hill', 'ash', 'doorway', 'charredBridge', 'nope']) expect(propFor('battle', t), t).toBeNull();
    for (const t of ['grass', 'road', 'floor', 'water', 'bridge', 'nope']) expect(propFor('field', t), t).toBeNull();
    expect(propFor('battle', null)).toBeNull();
    expect(propFor('battle', 'toString')).toBeNull();
  });

  it('given a prop, then the ground under it is flat (no prop of its own)', () => {
    for (const [kind, ids] of [['battle', BATTLE], ['field', FIELD]] as const) {
      for (const t of ids) expect(propFor(kind, propFor(kind, t)!.ground), `${kind} ${t}`).toBeNull();
    }
  });

  it('given low props, then they draw behind a figure on their square and never fade; tall ones fade', () => {
    for (const t of ['forest', 'grave', 'rubble']) expect(propFor('battle', t)).toMatchObject({ tall: false, bias: -0.2 });
    expect(propFor('field', 'shrub')).toMatchObject({ tall: false });
    for (const t of ['wall', 'woodwall', 'doorClosed', 'doorOpen']) expect(propFor('battle', t)).toMatchObject({ tall: true, bias: 0 });
    for (const t of ['wall', 'building', 'door', 'tree']) expect(propFor('field', t)).toMatchObject({ tall: true });
  });

  it('given a row of walls, then side faces show only at the ends and where the family changes', () => {
    const key = { W: 'wall', P: 'woodwall', D: 'doorClosed', '.': 'grass' };
    const at = grid(['WWW.', 'W...', 'W...'], key);
    const wall = propFor('battle', 'wall')!;
    expect(faceMask(wall, at, 0, 0)).toEqual({ left: false, right: false }); // walls below and to the right
    expect(faceMask(wall, at, 1, 0)).toEqual({ left: true, right: false });
    expect(faceMask(wall, at, 2, 0)).toEqual({ left: true, right: true });
    expect(faceMask(wall, at, 0, 2)).toEqual({ left: true, right: true });
    // A lone wall shows both faces.
    expect(faceMask(wall, grid(['.W.'], key), 1, 0)).toEqual({ left: true, right: true });
    // A taller palisade next to a stone wall: the stone wall's face is hidden (same family, neighbour not shorter);
    // the palisade's face toward the shorter wall shows.
    const mix = grid(['WP'], key);
    expect(faceMask(wall, mix, 0, 0).right).toBe(false);
    expect(faceMask(propFor('battle', 'woodwall')!, grid(['PW'], key), 0, 0).right).toBe(true);
    // Doors join their wall.
    expect(faceMask(wall, grid(['WD'], key), 0, 0).right).toBe(false);
  });

  it('given a house next to a wall, then the faces between them show (different families)', () => {
    const at = grid(['BW', 'B.'], { B: 'building', W: 'wall', '.': 'grass' }, 'field');
    const house = propFor('field', 'building')!;
    expect(faceMask(house, at, 0, 0)).toEqual({ left: false, right: true });
    expect(faceMask(house, at, 0, 1)).toEqual({ left: true, right: true });    // A field door is part of its house: no face between them.
    const row = grid(['BDB'], { B: 'building', D: 'door' }, 'field');
    expect(faceMask(house, row, 0, 0).right).toBe(false);
    expect(faceMask(propFor('field', 'door')!, row, 1, 0).right).toBe(false);
  });

  it('given a prop on the diamond board, then its rect is its diamond plus its height', () => {
    const proj = makeProjection('iso', 16, 12);
    const tree = propFor('field', 'tree')!;
    const c = proj.center({ x: 5, y: 5 });
    const r = propRect(proj, { x: 5, y: 5 }, tree);
    expect(r.y + r.h).toBe(c.y + T / 2);
    expect(r.y).toBe(c.y - T / 2 - tree.height * T);
    expect(r.x).toBe(c.x - T);
    expect(r.w).toBe(2 * T);
  });

  it('given a figure behind a tall prop, then that prop fades; in front, or a low prop, nothing fades', () => {
    const proj = makeProjection('iso', 16, 12);
    const tree = propFor('field', 'tree')!;
    const bush = propFor('battle', 'forest')!;
    const at = (x: number, y: number, spec: PropSpec, key = `${x},${y}`) => ({ key, rect: propRect(proj, { x, y }, spec), depth: proj.depth({ x, y }, spec.bias), tall: spec.tall });
    const fig = (x: number, y: number) => {
      const c = proj.center({ x, y });
      return { rect: figureRect(c.x, c.y), depth: proj.depth({ x, y }) };
    };
    expect([...occluders([at(5, 5, tree)], [fig(4, 4)])]).toEqual(['5,5']);
    expect(occluders([at(5, 5, tree)], [fig(6, 6)]).size).toBe(0);
    expect(occluders([at(5, 5, bush)], [fig(4, 4)]).size).toBe(0);
    expect(occluders([at(15, 0, tree)], [fig(0, 11)]).size).toBe(0);
    expect(occluders([at(5, 5, tree)], []).size).toBe(0);
  });

  it('given every square, then a bush draws behind a figure on its square and in front of figures one diagonal back', () => {
    const proj = makeProjection('iso', 16, 12);
    const bush = propFor('battle', 'forest')!;
    for (let y = 0; y < 12; y++) for (let x = 0; x < 16; x++) {
      const d = proj.depth({ x, y }, bush.bias);
      expect(d).toBeLessThan(proj.depth({ x, y }));
      if (x > 0) expect(d).toBeGreaterThan(proj.depth({ x: x - 1, y }, 0.5));
      if (y > 0) expect(d).toBeGreaterThan(proj.depth({ x, y: y - 1 }, 0.5));
    }
  });
});
