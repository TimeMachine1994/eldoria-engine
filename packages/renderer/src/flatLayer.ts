/**
 * Ground drawn in square space: tiles, the painting, the grid and every square highlight. The outer
 * container holds the projection's position and scale, the inner one its rotation, so a square-space drawing comes
 * out as the projected board (in square view both transforms are the identity).
 *
 * A Container draws its children in list order and ignores their depth, so children are kept in depth order here.
 */
import type Phaser from 'phaser';
import type { Projection } from '@eldoria/engine/view/view';

type Child = Phaser.GameObjects.GameObject & { depth: number; setDepth(d: number): unknown };

export class FlatLayer {
  readonly outer: Phaser.GameObjects.Container;
  readonly inner: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, proj: Projection, depth: number) {
    const f = proj.flat;
    this.outer = scene.add.container(f.x, f.y).setScale(f.scaleX, f.scaleY).setDepth(depth);
    this.inner = scene.make.container({ x: 0, y: 0 }, false).setRotation(f.rotation);
    this.outer.add(this.inner);
  }

  /** Add an object (made with scene.make, or already on the scene) at a depth within the layer. */
  add<T extends Phaser.GameObjects.GameObject>(obj: T, depth = 0): T {
    const c = obj as unknown as Child;
    c.setDepth(depth);
    const list = this.inner.list as Child[];
    // After the last child at the same depth or lower, so equal depths keep the order they were added in.
    let lo = 0, hi = list.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid].depth <= depth) lo = mid + 1;
      else hi = mid;
    }
    this.inner.addAt(obj, lo);
    return obj;
  }

  /** Move a child of the layer to another depth. */
  setDepthOf(obj: Phaser.GameObjects.GameObject, depth: number): void {
    if ((obj as unknown as Child).depth === depth && this.inner.exists(obj)) return;
    this.inner.remove(obj);
    this.add(obj, depth);
  }
}
