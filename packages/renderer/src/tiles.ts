/**
 * Map tiles from the Muse tile atlas (public/tiles/, built by scripts/slice_tiles.py). The frame choice is in
 * tilePick.ts. An id with no entry, or a build with no atlas, keeps the code-drawn texture from art.ts.
 */
import type Phaser from 'phaser';
import { assets } from './assets';
import { tileFrames, type TerrainAt, type TileSet } from '@eldoria/engine/view/tilePick';
import type { FlatLayer } from './flatLayer';

export type { TileSet } from '@eldoria/engine/view/tilePick';

/** File names in public/tiles at build time; vite.config.ts writes the list in. */
const tileFiles = (): string[] => assets().tiles;
const ATLAS = 'tiles';
const SET = 'tileset';

/** Queue the tile atlas when this build has one. Call from a scene's preload(). */
export function preloadTiles(scene: Phaser.Scene): void {
  if (!tileFiles().includes('tiles.png') || !tileFiles().includes('terrain.json')) return;
  if (!scene.textures.exists(ATLAS)) scene.load.atlas(ATLAS, 'tiles/tiles.png', 'tiles/tiles.json');
  if (!scene.cache.json.exists(SET)) scene.load.json(SET, 'tiles/terrain.json');
}

/** The images that draw one square: the ground, and an edge overlay when it meets other ground. */
export interface TileSlot {
  base: Phaser.GameObjects.Image;
  edge: Phaser.GameObjects.Image | null;
}

/** Draws map squares from the atlas, or from the code-drawn textures when there is no tile for an id. */
export class TilePainter {
  readonly set: TileSet | null;

  /** With a layer, the images go into it (the projected ground); otherwise onto the scene. */
  constructor(private scene: Phaser.Scene, private layer?: FlatLayer) {
    const ok = scene.textures.exists(ATLAS) && scene.cache.json.exists(SET);
    this.set = ok ? (scene.cache.json.get(SET) as TileSet) : null;
  }

  /**
   * Draw (or redraw) the square at map (x, y), centred at (px, py). `fallback` is the code-drawn texture key.
   * Pass the slot from an earlier call to reuse its images.
   */
  paint(slot: TileSlot | null, id: string, x: number, y: number, at: TerrainAt, px: number, py: number, fallback: string): TileSlot {
    const f = tileFrames(this.set, id, x, y, at);
    const base = slot?.base ?? this.image(px, py, fallback);
    if (f) base.setTexture(ATLAS, f.base);
    else base.setTexture(fallback);
    let edge = slot?.edge ?? null;
    if (f?.edge) {
      if (!edge) edge = this.image(px, py, ATLAS, f.edge);
      else edge.setTexture(ATLAS, f.edge).setVisible(true);
    } else if (edge) {
      edge.setVisible(false);
    }
    return { base, edge };
  }

  private image(x: number, y: number, key: string, frame?: string): Phaser.GameObjects.Image {
    if (!this.layer) return this.scene.add.image(x, y, key, frame).setDepth(0);
    return this.layer.add(this.scene.make.image({ x, y, key, frame }, false), 0);
  }
}
