/**
 * Standing props on the isometric board (walls, palisades, doors, houses, trees, bushes, graves, stones): drawn
 * in code, or taken from an optional props atlas in the art pack (props/props.png + props/props.json; frame names
 * in static/packs/eldoria/props/README.md). What stands up, how tall and which blocks join is
 * @eldoria/engine/view/props. Props are upright images on the scene, ordered with the figures by proj.depth.
 */
import type Phaser from 'phaser';
import { squareHash } from '@eldoria/engine/view/tilePick';
import { faceMask, occluders, propFor, propRect, type PropSpec, type ScreenRect } from '@eldoria/engine/view/props';
import type { Projection } from '@eldoria/engine/view/view';
import { assets } from './assets';
import { crispTexture } from './hidpi';

const ATLAS = 'props';
const FADE = 0.4;
const VARIANTS = 3;

/** Queue the props atlas when the pack has one. Call from a scene's preload(). */
export function preloadProps(scene: Phaser.Scene): void {
  const files = assets().props ?? [];
  if (!files.includes('props.png') || !files.includes('props.json') || scene.textures.exists(ATLAS)) return;
  scene.load.atlas(ATLAS, 'props/props.png', 'props/props.json');
}

type Pt = [number, number];
type G = Phaser.GameObjects.Graphics;
const poly = (g: G, color: number, pts: Pt[], alpha = 1): void => {
  g.fillStyle(color, alpha).beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) g.lineTo(x, y);
  g.closePath().fillPath();
};

/**
 * Draw one prop into a texture 2T wide and T + height*T tall. The ground diamond fills the bottom T rows: its
 * centre is at (T, h - T/2), so the image is placed at the square's centre with origin (0.5, (h - T/2) / h).
 */
function drawProp(g: G, spec: PropSpec, terrain: string, T: number, mask: { left: boolean; right: boolean }, variant: number): { w: number; h: number } {
  const H = Math.round(spec.height * T);
  const w = 2 * T, h = T + H;
  const cx = T, gy = h - T / 2; // ground diamond centre
  const L: Pt = [0, gy], R: Pt = [w, gy], B: Pt = [cx, h], Tp: Pt = [cx, gy - T / 2];
  const up = (p: Pt, d = H): Pt => [p[0], p[1] - d];
  const p = spec.palette;
  const faces = (body: number, left: number, right: number, detail?: (side: 'left' | 'right', a: Pt, b: Pt, d: number) => void): void => {
    if (mask.left) {
      poly(g, left, [up(L, body), up(B, body), B, L]);
      detail?.('left', L, B, body);
    }
    if (mask.right) {
      poly(g, right, [up(B, body), up(R, body), R, B]);
      detail?.('right', B, R, body);
    }
  };
  const top = (d: number, color: number): void => poly(g, color, [up(Tp, d), up(R, d), up(B, d), up(L, d)]);
  /** A line across a face at height t (0 ground, 1 top). */
  const across = (a: Pt, b: Pt, y: number, color: number, width = 1.5): void => {
    g.lineStyle(width, color, 0.9).lineBetween(a[0], a[1] - y, b[0], b[1] - y);
  };
  switch (spec.shape) {
    case 'block': {
      const stakes = terrain === 'woodwall';
      faces(H, p.left, p.right, (_side, a, b, d) => {
        if (stakes) {
          for (let i = 1; i < 8; i++) {
            const t = i / 8, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
            g.lineStyle(2, p.accent, 0.8).lineBetween(x, y, x, y - d);
          }
          across(a, b, d * 0.25, p.accent, 3);
          across(a, b, d * 0.7, p.accent, 3);
        } else {
          for (let k = 1; k < 4; k++) across(a, b, (d * k) / 4, p.accent, 1.2);
          for (let k = 0; k < 4; k++) {
            const t = (k % 2 ? 0.3 : 0.65), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t - (d * k) / 4;
            g.lineStyle(1.2, p.accent, 0.9).lineBetween(x, y, x, y - d / 4);
          }
        }
      });
      top(H, p.top);
      if (stakes) {
        // Pointed stake tips along the visible top edges.
        for (const [a, b, on] of [[L, B, mask.left], [B, R, mask.right]] as const) {
          if (!on) continue;
          for (let i = 0; i < 8; i++) {
            const t0 = i / 8, t1 = (i + 1) / 8;
            const x0 = a[0] + (b[0] - a[0]) * t0, y0 = a[1] + (b[1] - a[1]) * t0 - H;
            const x1 = a[0] + (b[0] - a[0]) * t1, y1 = a[1] + (b[1] - a[1]) * t1 - H;
            poly(g, p.top, [[x0, y0], [x1, y1], [(x0 + x1) / 2, (y0 + y1) / 2 - 6]]);
          }
        }
      }
      break;
    }
    case 'door': {
      const open = terrain === 'doorOpen';
      faces(H, p.left, p.right, (_side, a, b, d) => {
        const at = (t: number, y: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - y];
        const leaf: Pt[] = [at(0.28, 0), at(0.72, 0), at(0.72, d * 0.78), at(0.28, d * 0.78)];
        poly(g, open ? 0x1a1410 : p.accent, leaf);
        if (!open) {
          g.lineStyle(1.5, 0x3b2410, 0.9);
          for (const t of [0.43, 0.57]) g.lineBetween(at(t, 0)[0], at(t, 0)[1], at(t, d * 0.78)[0], at(t, d * 0.78)[1]);
          const k = at(0.64, d * 0.4);
          g.fillStyle(0xd8b24a).fillCircle(k[0], k[1], 2.5);
        }
      });
      top(H, p.top);
      break;
    }
    case 'roof': {
      const body = Math.round(H * 0.55);
      const doorway = terrain === 'door';
      faces(body, p.left, p.right, (_side, a, b, d) => {
        across(a, b, d * 0.15, p.accent, 3);
        across(a, b, d - 2, p.accent, 3);
        const at = (t: number, y: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - y];
        if (doorway) {
          poly(g, 0x6b4423, [at(0.32, 0), at(0.68, 0), at(0.68, d * 0.82), at(0.32, d * 0.82)]);
          const k = at(0.6, d * 0.4);
          g.fillStyle(0xd8b24a).fillCircle(k[0], k[1], 2);
        } else {
          const m = at(0.5, 0);
          g.fillStyle(0x6fa0c8, 1).fillRect(m[0] - 5, m[1] - d * 0.75, 10, d * 0.35);
        }
      });
      // A hipped roof: four slopes up to the apex, lit from the right.
      const apex: Pt = [cx, gy - body - (H - body)];
      const e = (q: Pt): Pt => up(q, body);
      poly(g, 0x8c3322, [e(L), e(Tp), apex]);
      poly(g, 0xa63d28, [e(Tp), e(R), apex]);
      poly(g, p.top, [e(L), e(B), apex]);
      poly(g, 0xc9533a, [e(B), e(R), apex]);
      g.lineStyle(1.5, 0x5e2216, 0.8).lineBetween(e(B)[0], e(B)[1], apex[0], apex[1]);
      break;
    }
    case 'tree': {
      g.fillStyle(0x000000, 0.25).fillEllipse(cx, gy + 2, T * 1.1, T * 0.42);
      g.fillStyle(p.accent).fillRect(cx - 4, gy - H * 0.45, 8, H * 0.45);
      const dx = [-6, 4, 0][variant % 3], r = T * 0.48;
      const cy = gy - H * 0.62;
      g.fillStyle(p.left).fillCircle(cx + dx - 10, cy + 8, r * 0.75).fillCircle(cx + dx + 12, cy + 6, r * 0.7);
      g.fillStyle(p.top).fillCircle(cx + dx, cy - 4, r);
      g.fillStyle(p.right).fillCircle(cx + dx + 8, cy - 12, r * 0.5);
      break;
    }
    case 'bush': {
      const n = terrain === 'shrub' ? 1 : 2 + (variant % 2);
      const spots: Pt[] = [[cx - 14, gy - 2], [cx + 14, gy + 2], [cx, gy + 8]];
      for (const [x, y] of spots.slice(0, n)) {
        const r = terrain === 'shrub' ? T * 0.32 : T * 0.24;
        g.fillStyle(0x000000, 0.22).fillEllipse(x, y + r * 0.5, r * 2.2, r * 0.8);
        g.fillStyle(p.left).fillEllipse(x, y, r * 2, r * 1.5);
        g.fillStyle(p.top).fillEllipse(x - r * 0.2, y - r * 0.35, r * 1.4, r * 1);
      }
      break;
    }
    case 'grave': {
      g.fillStyle(p.accent).fillEllipse(cx, gy + 6, T * 0.75, T * 0.28);
      g.fillStyle(p.left).fillRoundedRect(cx - 8, gy - H, 16, H, { tl: 8, tr: 8, bl: 0, br: 0 });
      g.fillStyle(p.top).fillRoundedRect(cx - 8, gy - H, 11, H, { tl: 8, tr: 4, bl: 0, br: 0 });
      g.lineStyle(2, 0x6f6f68).lineBetween(cx, gy - H + 6, cx, gy - H + 16).lineBetween(cx - 4, gy - H + 9, cx + 4, gy - H + 9);
      break;
    }
    case 'stones': {
      const spots: Pt[] = [[cx - 16, gy], [cx + 10, gy - 6], [cx + 4, gy + 9], [cx - 4, gy - 10]];
      for (const [i, [x, y]] of spots.entries()) {
        if (i === 3 && variant % 2) continue;
        const r = 6 + ((i + variant) % 3) * 2;
        g.fillStyle(p.left).fillEllipse(x, y + 2, r * 2, r * 1.3);
        g.fillStyle(p.top).fillEllipse(x - 1, y - 1, r * 1.6, r * 0.9);
      }
      break;
    }
  }
  return { w, h };
}

const TRIM = 'trim';

/**
 * Add a frame cut to the drawn pixels of a code-drawn texture (its canvas), so each prop's quad covers only what it
 * draws: transparent margins still cost fill on software WebGL (no GPU).
 */
function trim(tex: Phaser.Textures.Texture): void {
  const src = tex.getSourceImage() as HTMLCanvasElement | HTMLImageElement;
  if (!(typeof HTMLCanvasElement !== 'undefined' && src instanceof HTMLCanvasElement)) return;
  const ctx = src.getContext('2d');
  if (!ctx) return;
  const { width: w, height: h } = src;
  const data = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (data[(y * w + x) * 4 + 3] === 0) continue;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (x1 < 0) return;
  tex.add(TRIM, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
}

interface Placed {
  img: Phaser.GameObjects.Image;
  spec: PropSpec;
  key: string;
  rect: ScreenRect;
  depth: number;
  tall: boolean;
}

/** Draws and fades the standing props of one map on the isometric board. */
export class PropPainter {
  private placed = new Map<string, Placed>();

  constructor(private scene: Phaser.Scene, private proj: Projection, private kind: 'battle' | 'field') {}

  get size(): number {
    return this.placed.size;
  }

  /** The terrain to draw the flat tile under a square as: the prop's ground, or the terrain itself. */
  groundOf(terrain: string): string {
    return propFor(this.kind, terrain)?.ground ?? terrain;
  }

  /** Draw, replace or remove the prop on square (x, y). at() gives the terrain of any square (null off the map). */
  paint(x: number, y: number, terrain: string | null, at: (x: number, y: number) => string | null, tint?: number): void {
    const key = `${x},${y}`;
    const spec = propFor(this.kind, terrain);
    const old = this.placed.get(key);
    if (!spec || !terrain) {
      old?.img.destroy();
      this.placed.delete(key);
      return;
    }
    const blocky = spec.shape === 'block' || spec.shape === 'door' || spec.shape === 'roof';
    const mask = blocky ? faceMask(spec, (ax, ay) => propFor(this.kind, at(ax, ay)), x, y) : { left: true, right: true };
    const variant = Math.floor(squareHash(x, y, 7) * VARIANTS);
    const tex = this.texture(spec, terrain, mask, variant);
    const img = old?.img ?? this.scene.add.image(0, 0, tex.key, tex.frame);
    if (old) img.setTexture(tex.key, tex.frame);
    const c = this.proj.center({ x, y });
    const depth = this.proj.depth({ x, y }, spec.bias);
    img.setPosition(c.x, c.y).setOrigin(tex.ox, tex.oy).setDepth(depth).setAlpha(1);
    if (tint === undefined) img.clearTint();
    else img.setTint(tint);
    this.placed.set(key, { img, spec, key, rect: propRect(this.proj, { x, y }, spec), depth, tall: spec.tall });
  }

  /**
   * Once a frame: hide props outside the camera's view (the field's border holds many), then fade the visible tall
   * props that hide any target and give the others back full opacity.
   */
  fade(targets: Array<{ rect: ScreenRect; depth: number }>, view?: ScreenRect): void {
    const shown: Placed[] = [];
    for (const p of this.placed.values()) {
      const on = !view || (p.rect.x < view.x + view.w && view.x < p.rect.x + p.rect.w && p.rect.y < view.y + view.h && view.y < p.rect.y + p.rect.h);
      if (p.img.visible !== on) p.img.setVisible(on);
      if (on) shown.push(p);
    }
    const hide = occluders(shown, targets);
    for (const p of shown) {
      const a = hide.has(p.key) ? FADE : 1;
      if (p.img.alpha !== a) p.img.setAlpha(a);
    }
  }

  /** Alpha of the prop on a square (tests and debugging); null with no prop. */
  alphaAt(x: number, y: number): number | null {
    return this.placed.get(`${x},${y}`)?.img.alpha ?? null;
  }

  destroy(): void {
    for (const p of this.placed.values()) p.img.destroy();
    this.placed.clear();
  }

  /** A pack frame for the prop when the atlas has one, else the code-drawn texture (made once per game). */
  private texture(spec: PropSpec, terrain: string, mask: { left: boolean; right: boolean }, variant: number): { key: string; frame?: string; ox: number; oy: number } {
    const T = this.proj.tile;
    const textures = this.scene.textures;
    const m = `L${mask.left ? 1 : 0}R${mask.right ? 1 : 0}`;
    if (textures.exists(ATLAS)) {
      const atlas = textures.get(ATLAS);
      const n = atlas.getFrameNames().filter((f) => f.startsWith(`${terrain}/`) && /\/\d+$/.test(f)).length;
      const frame = [`${terrain}/${m}`, n ? `${terrain}/${variant % n}` : '', terrain].find((f) => f && atlas.has(f));
      if (frame) {
        const fh = atlas.get(frame).height;
        return { key: ATLAS, frame, ox: 0.5, oy: 1 - T / 2 / fh };
      }
    }
    const blocky = spec.shape === 'block' || spec.shape === 'door' || spec.shape === 'roof';
    const key = `prop-${this.kind}-${terrain}-${blocky ? m : `v${variant}`}`;
    const h = T + Math.round(spec.height * T);
    if (!textures.exists(key)) {
      const g = this.scene.make.graphics({ x: 0, y: 0 }, false);
      const size = drawProp(g, spec, terrain, T, mask, variant);
      g.generateTexture(key, size.w, size.h);
      g.destroy();
      crispTexture(this.scene, key);
      trim(textures.get(key));
    }
    // The ground diamond's centre (T, h - T/2) of the full drawing, measured in the trimmed frame.
    const f = textures.get(key).get(TRIM);
    const frame = f.name === TRIM ? TRIM : undefined;
    const x0 = frame ? f.cutX : 0, y0 = frame ? f.cutY : 0;
    return { key, frame, ox: (T - x0) / f.width, oy: (h - T / 2 - y0) / f.height };
  }
}
