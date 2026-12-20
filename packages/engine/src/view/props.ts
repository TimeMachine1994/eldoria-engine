/**
 * Standing props on the isometric board: which terrain stands up (walls, doors, houses, trees, bushes, graves,
 * stones), how tall, which blocks join into one mass, and which tall props fade because something is behind them.
 * Pure (no Phaser), so the tests can check it; packages/renderer/src/props.ts draws with it. The square board has
 * no props.
 */
import type { Pos } from '../rules/grid';
import type { Projection } from './view';

export type PropShape = 'block' | 'roof' | 'door' | 'tree' | 'bush' | 'grave' | 'stones';
/** Blocks of one family join: no side face between neighbours. */
export type PropFamily = 'wall' | 'building' | null;

export interface PropSpec {
  shape: PropShape;
  /** Height above the ground in squares (1 = TILE world px). */
  height: number;
  family: PropFamily;
  /** Terrain the ground tile under the prop draws as (a tree square's tile is grass, not a flat tree). */
  ground: string;
  /** Depth bias with proj.depth: negative = behind a figure on the same square. */
  bias: number;
  /** Tall props fade when something is behind them. */
  tall: boolean;
  /** Colours for the code-drawn art. */
  palette: { top: number; left: number; right: number; accent: number };
}

const STONE = { top: 0x9a958c, left: 0x6e6a64, right: 0x84807a, accent: 0x4a4743 };
const WOOD = { top: 0x9c6a38, left: 0x6b4423, right: 0x7f5229, accent: 0x3b2410 };
const DOOR = { top: 0x8a8378, left: 0x6e6a64, right: 0x84807a, accent: 0x8a5a2b };
const HOUSE = { top: 0xb5442e, left: 0xd9c9a3, right: 0xe8dcbc, accent: 0x6b3a22 };
const LEAF = { top: 0x2d6a30, left: 0x1f4d22, right: 0x3e7f3a, accent: 0x5a3a1e };
const GRAVE = { top: 0xb4b4ac, left: 0x8c8c84, right: 0xa0a098, accent: 0x6b5a40 };
const ROCK = { top: 0x9a9488, left: 0x6f695d, right: 0x8c8577, accent: 0x4f4a42 };

const S = (shape: PropShape, height: number, family: PropFamily, ground: string, palette: PropSpec['palette']): PropSpec => {
  const low = shape === 'bush' || shape === 'grave' || shape === 'stones';
  return { shape, height, family, ground, bias: low ? -0.2 : 0, tall: !low, palette };
};

const BATTLE: Record<string, PropSpec> = {
  wall: S('block', 1, 'wall', 'road', STONE),
  woodwall: S('block', 1.2, 'wall', 'grass', WOOD),
  doorClosed: S('door', 1, 'wall', 'road', DOOR),
  doorOpen: S('door', 1, 'wall', 'road', DOOR),
  forest: S('bush', 0.45, null, 'grass', LEAF),
  grave: S('grave', 0.5, null, 'grass', GRAVE),
  rubble: S('stones', 0.25, null, 'grass', ROCK),
};

const FIELD: Record<string, PropSpec> = {
  wall: S('block', 1, 'wall', 'floor', STONE),
  building: S('roof', 1.6, 'building', 'floor', HOUSE),
  // A field door is the doorway of a house: part of the house block, with a door on its walls.
  door: S('roof', 1.6, 'building', 'floor', HOUSE),
  tree: S('tree', 1.8, null, 'grass', LEAF),
  shrub: S('bush', 0.5, null, 'grass', LEAF),
};

/** The prop for a terrain id on a battle map or the field; null for flat ground (grass, road, water, bridge...). */
export function propFor(kind: 'battle' | 'field', terrain: string | null): PropSpec | null {
  if (!terrain) return null;
  const table = kind === 'battle' ? BATTLE : FIELD;
  return Object.hasOwn(table, terrain) ? table[terrain] : null;
}

/**
 * Which side faces a block draws: left = its +y side (screen down-left), right = its +x side (screen down-right).
 * A face shows unless the neighbour on that side is a block of the same family and at least as tall.
 * Back faces (-x, -y) never show from this angle.
 */
export function faceMask(spec: PropSpec, at: (x: number, y: number) => PropSpec | null, x: number, y: number): { left: boolean; right: boolean } {
  const open = (n: PropSpec | null): boolean => !n || !spec.family || n.family !== spec.family || n.height < spec.height;
  return { left: open(at(x, y + 1)), right: open(at(x + 1, y)) };
}

export interface ScreenRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The world-space rect a prop covers on screen: its ground diamond plus its height above it. */
export function propRect(proj: Projection, p: Pos, spec: PropSpec): ScreenRect {
  const c = proj.center(p);
  const top = c.y - proj.cell.h / 2 - spec.height * proj.tile;
  return { x: c.x - proj.cell.w / 2, y: top, w: proj.cell.w, h: c.y + proj.cell.h / 2 - top };
}

/** The screen rect of a standing figure whose feet are at (x, y). */
export const figureRect = (x: number, y: number): ScreenRect => ({ x: x - 18, y: y - 64, w: 36, h: 64 });

const overlap = (a: ScreenRect, b: ScreenRect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Keys of tall props to fade: they overlap a target on screen and are nearer the viewer (drawn over it). */
export function occluders(
  props: Iterable<{ key: string; rect: ScreenRect; depth: number; tall: boolean }>,
  targets: Array<{ rect: ScreenRect; depth: number }>,
): Set<string> {
  const out = new Set<string>();
  for (const p of props) {
    if (!p.tall) continue;
    if (targets.some((t) => p.depth > t.depth && overlap(p.rect, t.rect))) out.add(p.key);
  }
  return out;
}
