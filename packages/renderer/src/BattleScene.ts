import Phaser from 'phaser';
import { takeAiTurn } from '@eldoria/engine/rules/ai';
import { type AttackResult, type Battle, type BattleEvent, type Command, type Outcome, SPELLS } from '@eldoria/engine/rules/battle';
import { distanceFeet, key, lineOfSight, type Pos, type Reach, samePos } from '@eldoria/engine/rules/grid';
import { type Attack, type SpellId, type Unit } from '@eldoria/engine/rules/units';
import { preloadTiles, TilePainter, type TileSlot } from './tiles';
import { LEGEND } from '@eldoria/engine/rules/terrain';
import { addPaintedMap, CHANGED_TILE_DEPTH, preloadPaintedMap } from './paintedMap';
import { addFigure, HATERADE_GREEN, makeHeroTexture, makeTerrainTextures, makeUnitTexture, preloadSpriteSheets, turnFigure } from './art';
import { cursorKey, cursorStep, facingFor, outline, pointVerb, roundBanner, rushSpeed, shakeFor, type CursorKey } from '@eldoria/engine/view/juice';
import { pushPadField } from './pad';
import { assets } from './assets';
import { unitFigure } from '@eldoria/engine/rpg/castSprites';
import { clampScroll as clampAxis, damagePopup, flagSquares, frameUnits } from '@eldoria/engine/view/battleUx';
import { actLabel, actParts, backStep, heroActs, nextAct, sameAct, type Act } from '@eldoria/engine/view/actionBar';
import type { HudButton, HudCommand, HudState, HudUnit } from './hud';
import { goRoundPlan, noAttackReason, noStepReason, planCommands, plansFullAttack, planTap, type Plan, type TapMode } from '@eldoria/engine/view/tapPlan';
import { type Layout, TILE } from '@eldoria/engine/view/layout';
import { currentMapView, makeProjection, type MapView, type Projection } from '@eldoria/engine/view/view';
import { FlatLayer } from './flatLayer';
import { PropPainter, preloadProps } from './props';
import { figureRect } from '@eldoria/engine/view/props';
import { extendTrail } from '@eldoria/engine/view/route';
import { FIGHTS, type FightId, newBattle, nextFight } from '@eldoria/engine/scenario';
import { animMs, type BattleSpeed, type Facing } from '@eldoria/engine/rpg/types';

export { layoutFor } from '@eldoria/engine/view/layout';
export type { Layout };

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
// FL: brighter colours for numbers that float over the map.
const FL = { bad: '#ff6b5b', gold: '#f4d35e', warn: '#ffa53d' };

type Mode = TapMode;

interface Token {
  c: Phaser.GameObjects.Container;
  hp: Phaser.GameObjects.Graphics;
  tag: Phaser.GameObjects.Text;
  /** The figure itself, inside the container: it hops, bobs and flashes; the container moves square to square. */
  body: Phaser.GameObjects.Image | Phaser.GameObjects.Container;
  /** The images that flash white on a hit. */
  imgs: Phaser.GameObjects.Image[];
  /** A pixel figure that can turn (heroes, Haterades, townsfolk): its id and image. */
  turn?: { id: string; img: Phaser.GameObjects.Image; facing: Facing };
  /** The body's resting y inside the container. */
  by: number;
}


/** Optional links from a battle to the RPG layer (src/main.ts). The battle runs the same without them. */
export interface BattleHooks {
  /** A moment in the fight, for tutorial hints: battle:previewed, battle:moved, battle:aoo-warned, battle:attacked, battle:turn-ended. */
  event?(name: string): void;
  /** The fight ended. Called once, a moment after the outcome shows. */
  end?(outcome: Outcome, battle: Battle): void;
  /** The Battle speed setting, read each time so a change in Settings counts at once. Default normal. */
  speed?(): BattleSpeed;
  /** The Fight menu setting: Expanded (true) or Simple. The View button and Start change it (D-257). */
  view?: { get(): boolean; set(expanded: boolean): void };
  /** Everything the HUD shows, after every change (see hud.ts). */
  hud?(state: HudState): void;
  /** The terrain under the pointer or cursor, as one line ("Undergrowth: 20% concealment"). */
  hover?(text: string): void;
  /** A window or dialogue is open over the battle: keys belong to it. */
  blocked?(): boolean;
  /** Show a band across the map for `ms` (round start, victory, defeat). */
  banner?(b: { text: string; sub: string; tone: 'round' | 'win' | 'lose'; ms: number }): void;
}

/** What the scene starts (and restarts) with. Only battle and layout are needed; the rest has defaults. */
export interface BattleInit {
  battle: Battle;
  layout: Layout;
  /** Which Gravewatch Ford fight this is (the plain prototype's Next fight / Play again button). Default ghouls. */
  fight?: FightId;
  hooks?: BattleHooks;
  avoidAoO?: boolean;
  /** Left-hand phone layout (Settings): buttons and zoom mirrored. Default off. */
  leftHand?: boolean;
  sideName?: string;
  /** Optional: each hero's token look by unit id (Character.look), drawn when the hero has no art. */
  looks?: Record<string, { color: string; shape: string; sprite?: string }>;
  /** Isometric or square board (Settings > Map view, ?view=). Default: the ?view= override, else isometric. */
  mapView?: MapView;
}

export class BattleScene extends Phaser.Scene {
  battle!: Battle;
  fight: FightId = 'ghouls';
  private hooks: BattleHooks = {};
  private sideName = 'The Haterades';
  private ended = false;
  private L!: Layout;
  private tokens = new Map<string, Token>();
  private tiles = new Map<string, TileSlot>();
  /** The painted layer's layout character at a square, or null when the map has no painting. */
  private paintedAt: ((x: number, y: number) => string | null) | null = null;
  private painter!: TilePainter;
  /** Where squares are drawn, and the ground layers drawn in square space under its transform. */
  private mapView: MapView = 'iso';
  private proj!: Projection;
  private ground!: FlatLayer;
  private groundTop!: FlatLayer;
  /** Standing props on the isometric board (walls, doors, undergrowth, graves); null on the square board. */
  props: PropPainter | null = null;
  private fieldGfx!: Phaser.GameObjects.Graphics;
  private overlay!: Phaser.GameObjects.Graphics;
  private planGfx!: Phaser.GameObjects.Graphics;
  private queue: BattleEvent[] = [];
  private busy = false;
  /** Repeat timer while the pad's cross is held. */
  private padTimer = 0;
  /** The player tapped (or pressed A or Enter) during the foes' turns: play the rest of them faster (D-256). */
  private rush = false;
  private mode: Mode = 'move';
  private plan: Plan | null = null;
  private moves = new Map<string, Reach>();
  private doubles = new Map<string, { mid: Pos; first: Reach; second: Reach }>();
  private steps: Pos[] = [];
  private withdraws = new Map<string, Reach>();
  private weapon = new Map<string, number>();
  /** Heroes whose Weapon button is on the Power Attack choice (D-228). */
  private powerOn = new Set<string>();
  private spellPick = new Map<string, number>();
  /** What each hero used last: a caster's next turn starts with the spell on the action bar. */
  private lastAct = new Map<string, 'spell' | 'weapon'>();
  private fullAttack = true;
  /** Off by default: moves take the shortest route and only warn about attacks of opportunity. */
  private avoid = false;
  private hoverText = '';
  private note = '';
  /** The foe whose danger area is shaded (tapped while out of reach), or null. */
  private dangerOf: string | null = null;
  private leftHand = false;
  private drag: { x: number; y: number; sx: number; sy: number; moved: boolean } | null = null;
  private pinch: { dist: number; zoom: number } | null = null;
  /** The route the player draws with the d-pad cursor or a drag that starts on the hero (D-261). */
  private trail: Pos[] | null = null;
  /** A finger or mouse went down on the hero: the drag draws a route instead of moving the camera. */
  private routeDrag = false;
  /** Hero token looks (colour, shape) by unit id, for heroes with no art. */
  private looks: Record<string, { color: string; shape: string; sprite?: string }> = {};
  /** Roll and damage popups still on screen. */
  private floaters = new Set<Phaser.GameObjects.Text>();
  /** The square cursor (D-254): follows the mouse, or the arrow keys; Enter acts on its square. */
  private cursor!: Phaser.GameObjects.Graphics;
  private cursorAt: Pos | null = null;
  /** The hero who bobs in place while it is their turn. */
  private bobbing: string | null = null;
  private bannerRound = 0;
  private cursorGlide: Phaser.Tweens.Tween | null = null;

  constructor() {
    super('battle');
  }

  /** Bumped on every (re)start, so turns still playing for the old layout stop when a phone turns. */
  private gen = 0;

  init(data: BattleInit): void {
    this.gen += 1;
    this.looks = data.looks ?? {};
    this.floaters = new Set();
    this.battle = data.battle;
    this.mapView = data.mapView ?? currentMapView(undefined);
    this.proj = makeProjection(this.mapView, data.battle.map.width, data.battle.map.height);
    this.fight = data.fight ?? 'ghouls';
    this.L = data.layout;
    this.hooks = data.hooks ?? {};
    this.expanded = this.hooks.view?.get() ?? this.expanded;
    this.avoid = data.avoidAoO ?? false;
    this.leftHand = data.leftHand ?? false;
    this.sideName = data.sideName ?? 'The Haterades';
    this.ended = false;
    // The scene restarts when the window changes shape (a phone turns): start from clean state.
    this.tokens = new Map();
    this.tiles = new Map();
    this.queue = [];
    this.busy = false;
    this.rush = false;
    this.plan = null;
    this.mode = 'move';
    this.drag = null;
    this.pinch = null;
    this.cursorAt = null;
    this.bobbing = null;
    this.bannerRound = 0;
    this.cursorGlide = null;
  }

  /** What to restart this scene with for a new layout: the same battle, fight, hooks, looks and Avoid AoO setting. */
  restartData(layout: Layout): BattleInit {
    return { battle: this.battle, layout, fight: this.fight, hooks: this.hooks, avoidAoO: this.avoid, leftHand: this.leftHand, sideName: this.sideName, looks: this.looks, mapView: this.mapView };
  }

  /** Tell the RPG layer about a moment in the fight (tutorial hints, tips, unlocks). */
  private emit(event: string): void {
    this.hooks.event?.(event);
  }

  preload(): void {
    preloadSpriteSheets(this);
    preloadTiles(this);
    preloadProps(this);
    preloadPaintedMap(this, 'battle', this.battle.map.name);
    // Load only art that this build has; a unit without art keeps its code-drawn token.
    const have = artFiles();
    const slugs = new Set(this.battle.units.map((u) => u.art).filter((a): a is string => !!a));
    for (const slug of slugs) {
      if (have.has(`${slug}-sprite.png`)) this.load.image(`spr-${slug}`, artUrl(`${slug}-sprite.png`));
      if (have.has(`${slug}-portrait.png`)) this.load.image(`por-${slug}`, artUrl(`${slug}-portrait.png`));
    }
  }

  create(): void {
    makeTerrainTextures(this);
    const b = this.battle;
    // The ground (tiles, painting, grid, fields, reach) and the route and cursor over the figures are drawn in
    // square space; the layers project them.
    this.ground = new FlatLayer(this, this.proj, 0);
    this.groundTop = new FlatLayer(this, this.proj, 40);
    const gfx = (layer: FlatLayer, depth: number) => layer.add(this.make.graphics({}, false), depth);
    this.painter = new TilePainter(this, this.ground);
    // The diamond board draws tiles and standing props instead of the painting (painted from above).
    const iso = this.proj.kind === 'iso';
    this.props = iso ? new PropPainter(this, this.proj, 'battle') : null;
    this.paintedAt = iso ? null : addPaintedMap(this, 'battle', b.map.name, b.map.width, b.map.height, TILE, this.ground);
    for (const p of b.map.squares()) this.paintTile(p);
    // Over a painting the grid is a little stronger, so squares stay easy to count.
    const grid = gfx(this.ground, 1);
    grid.lineStyle(1, 0x000000, this.paintedAt ? 0.16 : 0.07);
    const MAP_W = b.map.width * TILE, MAP_H = b.map.height * TILE;
    for (let x = 0; x <= MAP_W; x += TILE) grid.lineBetween(x, 0, x, MAP_H);
    for (let y = 0; y <= MAP_H; y += TILE) grid.lineBetween(0, y, MAP_W, y);
    this.fieldGfx = gfx(this.ground, 2);
    this.overlay = gfx(this.ground, 3);
    this.planGfx = gfx(this.groundTop, 0);
    this.cursor = gfx(this.groundTop, 1).setVisible(false);
    this.drawCursorShape();
    this.tweens.add({ targets: this.cursor, scale: { from: 1, to: 1.08 }, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // The reach colours breathe a little, so the board reads as live without moving anything.
    this.tweens.add({ targets: this.overlay, alpha: { from: 1, to: 0.72 }, duration: 950, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    for (const u of b.units) this.addToken(u);
    this.drawFields();

    const cam = this.cameras.main;
    const { map } = this.L;
    cam.setViewport(map.x, map.y, map.w, map.h);
    cam.setZoom(this.L.phone ? 1 : this.fitZoom());
    this.clampScroll();
    // Open on the first hero and the nearest foes (on a phone the whole map is too small to tap).
    const first = b.units.find((x) => x.side === 'haterades' && !x.down);
    if (first) this.frameTurn(first, true, true);

    this.attach(b);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.speedUp();
      this.onDown(p);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onUp(p));
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (this.inMap(p)) this.zoomAt(p.x, p.y, dy < 0 ? 1.15 : 1 / 1.15);
    });
    const onKey = (e: KeyboardEvent): void => this.onKey(e);
    window.addEventListener('keydown', onKey);
    // The on-screen pad drives the same cursor on a phone: the cross moves it, A acts (A on the hero's own square picks
    // the next action), B steps back or undoes, Start switches Simple and Expanded (D-256, D-257, D-262). The field gets the pad back when the battle ends.
    const givePadBack = pushPadField({
      dir: (d) => this.padDir(d),
      a: () => this.cursorCmd('act'),
      b: (down) => { if (down) this.cursorCmd('cancel'); },
      start: () => { if (this.hero() && !this.busy) this.pressView(); },
    });
    this.onGone(() => {
      givePadBack();
      this.padDir(null);
      window.removeEventListener('keydown', onKey);
    });

    const scene = this;
    (window as unknown as { __proto: unknown }).__proto = {
      get battle() {
        return scene.battle;
      },
      scene: this,
      tileToClient: (x: number, y: number) => {
        const c = this.proj.center({ x, y });
        return this.toClient(...this.worldToGame(c.x, c.y));
      },
      zoom: (f: number) => this.zoomBy(f),
      layout: () => this.L.kind,
      isIdle: () => !this.busy && !this.tweens.isTweening(this.cameras.main),
    };
    void this.runUntilPlayer();
  }

  private attach(b: Battle): void {
    this.battle = b;
    b.onEvent = (e) => this.queue.push(e);
  }

  // ------------------------------------------------------------------ camera

  /**
   * A fast or flying foe on a small arena (the owl) can strike nearly every open square: pink on every square says
   * nothing, so the overlay is left off and the note says so in words (D-238).
   */
  private dangerEverywhere(foe: Unit): boolean {
    const open = [...this.battle.map.squares()].filter((p: Pos) => this.battle.map.passable(p)).length;
    return open > 0 && this.battle.dangerFrom(foe).size >= open * 0.85;
  }

  /** Fade tall props in front of a figure or the cursor (the isometric board only). */
  update(): void {
    if (!this.props) return;
    const targets = [...this.tokens.values()].filter((t) => t.c.alpha > 0).map((t) => ({ rect: figureRect(t.c.x, t.c.y), depth: t.c.depth }));
    if (this.cursorAt && this.cursor.visible) {
      const c = this.proj.center(this.cursorAt);
      targets.push({ rect: { x: c.x - this.proj.cell.w / 2, y: c.y - this.proj.cell.h / 2, w: this.proj.cell.w, h: this.proj.cell.h }, depth: this.proj.depth(this.cursorAt) });
    }
    const v = this.cameras.main.worldView;
    this.props.fade(targets, { x: v.x, y: v.y, w: v.width, h: v.height });
  }

  /** The battle map's size in world px: arenas differ (the owl ledge is 10x8, most fields 16x12). */
  private mapW(): number {
    return this.proj.bounds.w;
  }

  private mapH(): number {
    return this.proj.bounds.h;
  }

  /** Zoom that shows the whole map; a small arena is drawn bigger (up to 2.5x) and centered, not left in a corner. */
  private fitZoom(): number {
    return Math.min(2.5, this.L.map.w / this.mapW(), this.L.map.h / this.mapH());
  }

  /** Game-canvas point of a world point on the map camera (the camera zooms about its center). */
  private worldToGame(wx: number, wy: number): [number, number] {
    const cam = this.cameras.main;
    return [cam.x + cam.width / 2 + (wx - cam.scrollX - cam.width / 2) * cam.zoom, cam.y + cam.height / 2 + (wy - cam.scrollY - cam.height / 2) * cam.zoom];
  }

  private gameToWorld(gx: number, gy: number, zoom = this.cameras.main.zoom, sx = this.cameras.main.scrollX, sy = this.cameras.main.scrollY): Pos {
    const cam = this.cameras.main;
    return { x: sx + cam.width / 2 + (gx - cam.x - cam.width / 2) / zoom, y: sy + cam.height / 2 + (gy - cam.y - cam.height / 2) / zoom };
  }

  /** Keep the map in view: the visible edge never passes the map edge; a map smaller than the view stays centered. */
  private clampScroll(): void {
    const cam = this.cameras.main;
    cam.scrollX = clampAxis(cam.scrollX, cam.zoom, cam.width, this.mapW());
    cam.scrollY = clampAxis(cam.scrollY, cam.zoom, cam.height, this.mapH());
  }

  private inMap(p: { x: number; y: number }): boolean {
    const m = this.L.map;
    return p.x >= m.x && p.x < m.x + m.w && p.y >= m.y && p.y < m.y + m.h;
  }

  /** Zoom about the middle of the map view. */
  private zoomBy(factor: number): void {
    const m = this.L.map;
    this.zoomAt(m.x + m.w / 2, m.y + m.h / 2, factor);
  }

  private zoomAt(gx: number, gy: number, factor: number): void {
    const cam = this.cameras.main;
    this.tweens.killTweensOf(cam);
    const before = this.gameToWorld(gx, gy);
    const z = Phaser.Math.Clamp(cam.zoom * factor, this.fitZoom(), 2.5);
    cam.setZoom(z);
    const after = this.gameToWorld(gx, gy, z);
    cam.scrollX += before.x - after.x;
    cam.scrollY += before.y - after.y;
    this.clampScroll();
  }

  /**
   * Frame a unit and its nearest foes: at a turn start (on a phone, at a tap-sized zoom) and after a move
   * (keeping the player's zoom). Zooms out, within the limits, until the nearest foe shows.
   * On a desktop at the whole-map zoom everything shows already.
   */
  private frameTurn(u: Unit, turnStart = true, instant = false): void {
    const cam = this.cameras.main;
    const fit = this.fitZoom();
    if (!this.L.phone && cam.zoom <= fit + 0.01) return;
    const foes = this.battle.foesOf(u).map((f) => f.pos);
    // The diamond board is twice as wide: framing the nearest foes may zoom out no further than the square board's
    // whole-map zoom, so a square is never smaller on screen than in the square view.
    const b = this.battle.map;
    const squareFit = Math.min(2.5, this.L.map.w / (b.width * TILE), this.L.map.h / (b.height * TILE));
    const minZoom = this.proj.kind === 'iso' ? Math.max(fit, squareFit) : Math.min(fit, 2.5);
    const f = frameUnits(u.pos, foes, { w: cam.width, h: cam.height }, {
      tile: TILE, map: { w: b.width, h: b.height }, minZoom, maxZoom: 2.5,
      prefZoom: this.L.phone && turnStart ? this.tapZoom() : cam.zoom, project: (p) => this.proj.center(p), cell: this.proj.cell,
    });
    const sx = clampAxis(f.cx - cam.width / 2, f.zoom, cam.width, this.mapW());
    const sy = clampAxis(f.cy - cam.height / 2, f.zoom, cam.height, this.mapH());
    this.tweens.killTweensOf(cam);
    if (instant) {
      cam.setZoom(f.zoom).setScroll(sx, sy);
      return;
    }
    this.tweens.add({ targets: cam, zoom: f.zoom, scrollX: sx, scrollY: sy, duration: 280, ease: 'Sine.easeInOut' });
  }

  /** Phone zoom at a turn start: at least 1, and enough that a square is about 46 css px (the game may be scaled to fit). */
  private tapZoom(): number {
    const ds = this.scale.displayScale;
    const cssPerGamePx = 1 / Math.max(ds.x, ds.y, 1e-6);
    return Phaser.Math.Clamp(46 / (this.proj.cell.h * cssPerGamePx), 1, 2.5);
  }

  // ------------------------------------------------------------------ drawing

  private addToken(u: Unit): void {
    const spr = u.art && this.textures.exists(`spr-${u.art}`) ? `spr-${u.art}` : null;
    const ring = u.side === 'haterades' ? HATERADE_GREEN : 0xc0392b;
    // A pixel figure (or its sprite sheet) for every unit without campaign art: the hero's own figure,
    // a Haterade's, or the foe's (src/rpg/castSprites.ts). Old custom heroes with no figure keep their shape token.
    const figId = spr ? null : this.figureId(u);
    const at = this.proj.center(u.pos);
    const c = this.add.container(at.x, at.y);
    let img: Phaser.GameObjects.Image | Phaser.GameObjects.Container;
    let imgs: Phaser.GameObjects.Image[] = [];
    let turn: Token['turn'];
    if (spr) {
      // Standee: a coloured base under the feet, the figure rising above its square.
      const base = this.add.graphics();
      base.fillStyle(0x000000, 0.35).fillEllipse(0, TILE / 2 - 9, 40, 12);
      base.lineStyle(3, ring, 0.95).strokeEllipse(0, TILE / 2 - 9, 38, 11);
      const fig = this.add.image(0, TILE / 2 - 8, spr).setOrigin(0.5, 1);
      fig.setScale(Math.min(60 / fig.height, 54 / fig.width));
      c.add(base);
      img = fig;
      imgs = [fig];
    } else if (figId) {
      const f = addFigure(this, figId, ring)!;
      img = f.c;
      imgs = [f.img];
      turn = { id: figId, img: f.img, facing: 'down' };
    } else {
      const look = u.side === 'haterades' ? this.lookOf(u) : null;
      const tex = look ? `u-hero-${u.id}` : `u-${u.side}-${u.race}`;
      if (look) makeHeroTexture(this, tex, look.color, look.shape);
      else makeUnitTexture(this, tex, u.side, u.race);
      img = this.add.image(0, 0, tex);
      imgs = [img as Phaser.GameObjects.Image];
    }
    // Heroes with a shape token carry their initials; foes carry a short tag (G1, G2) to tell them apart.
    const mine = u.side === 'haterades' && !spr && !figId;
    const label = this.add.text(mine ? 2 : 15, mine ? -2 : 13, u.short.slice(0, mine ? 3 : 2), {
      fontFamily: FONT, fontSize: mine ? '12px' : '10px', fontStyle: 'bold', color: '#ffffff',
      stroke: '#2b2d42', strokeThickness: 3, backgroundColor: mine ? undefined : '#2b2d42',
    }).setOrigin(0.5).setVisible(u.side !== 'haterades' || mine);
    const hp = this.add.graphics();
    const tag = this.add.text(0, -6, '', { fontFamily: FONT, fontSize: '10px', fontStyle: 'bold', color: '#fff', backgroundColor: '#6a4cff' })
      .setOrigin(0.5).setVisible(false);
    c.add([img, label, hp, tag]);
    c.setDepth(this.proj.depth(u.pos));
    this.tokens.set(u.id, { c, hp, tag, body: img, imgs, turn, by: img.y });
    this.drawHp(u);
  }

  private drawHp(u: Unit): void {
    const t = this.tokens.get(u.id)!;
    const w = 36;
    const frac = Math.max(0, u.hp) / u.maxHp;
    t.hp.clear();
    // Under a campaign-art standee; just over a pixel figure's head; inside an old shape token's top.
    const standee = !!u.art && this.textures.exists(`spr-${u.art}`);
    const y = standee ? TILE / 2 - 6 : this.figureId(u) ? -TILE / 2 - 3 : -TILE / 2 + 1;
    t.hp.fillStyle(0x000000, 0.75).fillRect(-w / 2 - 1, y, w + 2, 6);
    t.hp.fillStyle(frac > 0.5 ? 0x63d471 : frac > 0.25 ? 0xf4d35e : 0xe5533d).fillRect(-w / 2, y + 1, w * frac, 4);
    const tag = u.paralyzedRounds > 0 ? `PARA ${u.paralyzedRounds}` : u.stuck ? 'STUCK' : u.prone ? 'PRONE' : u.burning ? 'BURNING' : '';
    t.tag.setText(tag ? ` ${tag} ` : '').setVisible(!!tag && !u.down)
      .setBackgroundColor(u.paralyzedRounds > 0 ? '#6a4cff' : u.burning ? '#c2410c' : '#8a6d1f');
  }

  private drawFields(): void {
    const g = this.fieldGfx;
    g.clear();
    for (const [k, f] of this.battle.fields) {
      const [x, y] = k.split(',').map(Number);
      const X = x * TILE, Y = y * TILE;
      if (f.grease) {
        g.fillStyle(0xc9a227, 0.35).fillRect(X, Y, TILE, TILE);
        g.lineStyle(2, 0x8a6d1f, 0.6);
        for (let d = 8; d < TILE * 2; d += 12) g.lineBetween(X + Math.max(0, d - TILE), Y + Math.min(TILE, d), X + Math.min(TILE, d), Y + Math.max(0, d - TILE));
      }
      if (f.web) {
        g.lineStyle(1.5, 0xf5f5f5, 0.75);
        g.lineBetween(X, Y, X + TILE, Y + TILE).lineBetween(X + TILE, Y, X, Y + TILE).lineBetween(X + TILE / 2, Y, X + TILE / 2, Y + TILE).lineBetween(X, Y + TILE / 2, X + TILE, Y + TILE / 2);
        g.strokeCircle(X + TILE / 2, Y + TILE / 2, 9).strokeCircle(X + TILE / 2, Y + TILE / 2, 18);
      }
      if (f.fire) {
        g.fillStyle(0xd9480f, 0.5).fillRect(X, Y, TILE, TILE);
        g.fillStyle(0xffa53d, 0.9);
        for (const [fx, h] of [[12, 18], [24, 26], [36, 16]]) g.fillTriangle(X + fx - 6, Y + TILE - 6, X + fx + 6, Y + TILE - 6, X + fx, Y + TILE - 6 - h);
      }
    }
  }

  private hero(): Unit | null {
    const b = this.battle;
    if (this.busy || b.outcome()) return null;
    const u = b.current();
    return u.side === 'haterades' && u.paralyzedRounds === 0 && !u.down ? u : null;
  }

  private square(g: Phaser.GameObjects.Graphics, p: Pos, color: number, alpha: number, edge?: number): void {
    g.fillStyle(color, alpha).fillRect(p.x * TILE + 1, p.y * TILE + 1, TILE - 2, TILE - 2);
    if (edge !== undefined) g.lineStyle(1, edge, 0.8).strokeRect(p.x * TILE + 2, p.y * TILE + 2, TILE - 4, TILE - 4);
  }

  /** Orange corner flag: leaving here, or this move, provokes an attack of opportunity. */
  private flag(g: Phaser.GameObjects.Graphics, p: Pos): void {
    const X = p.x * TILE + TILE, Y = p.y * TILE;
    g.fillStyle(0xff8c1a, 1).fillTriangle(X - 16, Y + 2, X - 2, Y + 2, X - 2, Y + 16);
    g.fillStyle(0x2b1600, 1).fillRect(X - 6, Y + 3, 2, 6).fillRect(X - 6, Y + 10, 2, 2);
  }

  private drawOverlay(): void {
    const g = this.overlay;
    const pg = this.planGfx;
    g.clear();
    pg.clear();
    const u = this.hero();
    if (!u) return;
    const b = this.battle;

    // Squares foes threaten: a red edge. Leaving one provokes. Only where the hero can go (and the hero's own square),
    // so the board is not covered in red boxes far from the fight (D-254).
    const reach = new Set<string>([key(u.pos)]);
    if (this.mode === 'move') {
      for (const [k] of this.doubles) reach.add(k);
      for (const [k] of this.moves) reach.add(k);
      for (const p of this.steps) reach.add(key(p));
    } else if (this.mode === 'withdraw') for (const [k] of this.withdraws) reach.add(k);
    for (const k of b.threatened(u.side).keys()) {
      if (!reach.has(k)) continue;
      const [x, y] = k.split(',').map(Number);
      g.lineStyle(2, 0xff3b3b, 0.7).strokeRect(x * TILE + 4, y * TILE + 4, TILE - 8, TILE - 8);
    }

    if (this.mode === 'move') {
      // Reach as areas with one outline each (a single move, then the double move around it), not a box per square.
      const single = [...this.moves].filter(([, r]) => r.cost > 0).map(([k]) => k);
      const double = [...this.doubles.keys()];
      for (const k of double) this.markReach(g, k, 0x7fb2ff, 0.26);
      for (const k of single) this.markReach(g, k, 0x3d8bfd, 0.46);
      this.strokeArea(g, [...double, ...single, key(u.pos)], 0xdbeafe, 0.9);
      this.strokeArea(g, [...single, key(u.pos)], 0xffffff, 0.95);
      // A mark in each square the hero can walk to (D-263): a dot for one move, a ring for a double move, so the walk
      // squares read at a glance next to the red attack squares.
      this.walkMarks(g, single, double);
      // A 5-foot step never provokes: those squares get a cyan edge (the step keeps the full attack too).
      for (const p of this.steps) g.lineStyle(2, 0x67e8f9, 0.95).strokeRect(p.x * TILE + 5, p.y * TILE + 5, TILE - 10, TILE - 10);
    } else if (this.mode === 'withdraw') {
      const ks = [...this.withdraws].filter(([, r]) => r.cost > 0).map(([k]) => k);
      for (const k of ks) this.markReach(g, k, 0xa855f7, 0.35);
      this.strokeArea(g, [...ks, key(u.pos)], 0xf3e8ff, 0.95);
    } else if (this.mode === 'spell' || this.mode === 'throw') {
      const spell = this.currentSpell(u);
      const range = this.mode === 'throw' ? 50 : spell ? SPELLS[spell].rangeFt : 0;
      for (const p of b.map.squares()) {
        if (distanceFeet(u.pos, p) <= range && lineOfSight(b.map, u.pos, p, (q) => b.map.blocksSight(q))) this.square(g, p, 0xf4d35e, 0.12);
      }
      // Where the hero can walk first: an outline and the walk dots, so the range stays readable.
      const single = [...this.moves].filter(([, r]) => r.cost > 0).map(([k]) => k);
      if (single.length) this.strokeArea(g, [...single, key(u.pos)], 0xffffff, 0.7);
      this.walkMarks(g, single, []);
      // Foes the spell or flask can hit from here: filled red, the foe next to the caster too.
      if (b.canStandard(u)) {
        for (const f of b.foesOf(u)) {
          if (f.down || this.planFor(u, f.pos)?.kind !== (this.mode === 'spell' ? 'cast' : 'throw')) continue;
          g.fillStyle(0xe5533d, 0.45).fillRect(f.pos.x * TILE + 1, f.pos.y * TILE + 1, TILE - 2, TILE - 2);
          g.lineStyle(3, 0xff6b5b, 1).strokeRect(f.pos.x * TILE + 2, f.pos.y * TILE + 2, TILE - 4, TILE - 4);
        }
      }
    }

    // The tapped foe's danger area, over the move colors: pink squares it could hit after one move.
    const dz = this.dangerOf ? b.units.find((x) => x.id === this.dangerOf) : undefined;
    if (dz && !dz.down && !this.dangerEverywhere(dz)) {
      for (const k of b.dangerFrom(dz)) {
        const [x, y] = k.split(',').map(Number);
        g.fillStyle(0xec4899, 0.5).fillRect(x * TILE + 1, y * TILE + 1, TILE - 2, TILE - 2);
        g.lineStyle(2, 0xfbcfe8, 0.9).strokeRect(x * TILE + 4, y * TILE + 4, TILE - 8, TILE - 8);
      }
      g.lineStyle(3, 0xf9a8d4, 1).strokeRect(dz.pos.x * TILE + 2, dz.pos.y * TILE + 2, TILE - 4, TILE - 4);
    }

    // Foes to tap: filled red when the hero can hit them from here, a red outline when a walk comes first.
    if (b.canStandard(u) && this.mode === 'move') {
      for (const f of b.foesOf(u)) {
        const pl = f.down ? null : this.planFor(u, f.pos);
        if (pl?.kind !== 'attack') continue;
        if (!pl.approach) g.fillStyle(0xe5533d, 0.45).fillRect(f.pos.x * TILE + 1, f.pos.y * TILE + 1, TILE - 2, TILE - 2);
        g.lineStyle(3, 0xff6b5b, 1).strokeRect(f.pos.x * TILE + 2, f.pos.y * TILE + 2, TILE - 4, TILE - 4);
      }
    }
    g.lineStyle(3, 0xf4d35e, 1).strokeRect(u.pos.x * TILE + 1, u.pos.y * TILE + 1, TILE - 2, TILE - 2);

    const pl = this.plan;
    // No plan yet: one flag on the hero's square if leaving it provokes (not one on every square in reach).
    if (!pl || !('path' in pl)) {
      if (this.mode === 'move') for (const p of flagSquares('overview', [u.pos], (q) => b.provokersAt(u, q).length > 0)) this.flag(pg, p);
    }
    // The route being drawn (D-261): a gold line with a dot on each square, until a preview takes it up.
    const tr = this.trail;
    if (tr && tr.length > 1 && !(pl && 'path' in pl && samePos(pl.path[pl.path.length - 1], tr[tr.length - 1]))) {
      const fits = !!b.pathReach(u, tr) || !!this.doubles.get(key(tr[tr.length - 1]));
      pg.lineStyle(3, fits ? 0xf4d35e : 0xbfc3cf, 0.95);
      pg.beginPath();
      tr.forEach((p, i) => (i ? pg.lineTo(p.x * TILE + TILE / 2, p.y * TILE + TILE / 2) : pg.moveTo(p.x * TILE + TILE / 2, p.y * TILE + TILE / 2)));
      pg.strokePath();
      for (const p of tr.slice(1)) pg.fillStyle(fits ? 0xf4d35e : 0xbfc3cf, 1).fillCircle(p.x * TILE + TILE / 2, p.y * TILE + TILE / 2, 3);
    }
    if (!pl) return;
    const walk = 'path' in pl ? pl : pl.kind === 'attack' ? pl.approach : undefined;
    if (walk) {
      pg.lineStyle(4, 0xffffff, 0.9);
      pg.beginPath();
      walk.path.forEach((p, i) => (i ? pg.lineTo(p.x * TILE + TILE / 2, p.y * TILE + TILE / 2) : pg.moveTo(p.x * TILE + TILE / 2, p.y * TILE + TILE / 2)));
      pg.strokePath();
      // Squares along this path where leaving provokes: orange fill and flag.
      for (const p of flagSquares(walk.kind, walk.path, (q) => b.provokersAt(u, q).length > 0)) {
        this.square(pg, p, 0xff8c1a, 0.45);
        this.flag(pg, p);
      }
      pg.lineStyle(3, 0xffffff, 1).strokeCircle(walk.to.x * TILE + TILE / 2, walk.to.y * TILE + TILE / 2, TILE / 2 - 4);
      pg.fillStyle(0xffffff, 0.25).fillCircle(walk.to.x * TILE + TILE / 2, walk.to.y * TILE + TILE / 2, TILE / 2 - 4);
    }
    if (pl.kind === 'attack') {
      const t = b.unit(pl.target);
      pg.lineStyle(4, 0xffffff, 1).strokeRect(t.pos.x * TILE - 2, t.pos.y * TILE - 2, TILE + 4, TILE + 4);
    } else if (pl.kind === 'cast') {
      for (const p of pl.area) this.square(pg, p, 0xf4d35e, 0.5, 0xffffff);
    } else if (pl.kind === 'throw') {
      for (const p of [pl.at, ...[-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: pl.at.x + dx, y: pl.at.y + dy })))]) {
        if (b.map.inBounds(p)) this.square(pg, p, 0xff8c1a, samePos(p, pl.at) ? 0.6 : 0.25);
      }
    } else if (pl.kind === 'door' || pl.kind === 'smash') {
      pg.lineStyle(4, 0xffffff, 1).strokeRect(pl.at.x * TILE - 2, pl.at.y * TILE - 2, TILE + 4, TILE + 4);
    }
  }

  /** A square in reach. Provoking routes get their flags only on the previewed path (drawOverlay). */
  /** Walk marks (D-263): a white dot in each square one move reaches, a pale ring in each square a double move reaches. */
  private walkMarks(g: Phaser.GameObjects.Graphics, single: string[], double: string[]): void {
    const b = this.battle;
    const r = Math.max(4, Math.round(TILE * 0.11));
    const at = (k: string): [number, number] | null => {
      const [x, y] = k.split(',').map(Number);
      return b.unitAt({ x, y }) ? null : [x * TILE + TILE / 2, y * TILE + TILE / 2];
    };
    const one = new Set(single);
    for (const k of double) {
      const c = one.has(k) ? null : at(k);
      if (c) g.lineStyle(2, 0xdbeafe, 0.9).strokeCircle(c[0], c[1], r);
    }
    for (const k of single) {
      const c = at(k);
      if (!c) continue;
      g.fillStyle(0x0b1a3a, 0.55).fillCircle(c[0], c[1] + 1, r + 1);
      g.fillStyle(0xffffff, 0.95).fillCircle(c[0], c[1], r);
    }
  }

  private markReach(g: Phaser.GameObjects.Graphics, k: string, color: number, alpha: number): void {
    const [x, y] = k.split(',').map(Number);
    g.fillStyle(color, alpha).fillRect(x * TILE, y * TILE, TILE, TILE);
  }

  /** One outline around a set of squares (juice.outline). */
  private strokeArea(g: Phaser.GameObjects.Graphics, keys: string[], color: number, alpha: number): void {
    g.lineStyle(2, color, alpha);
    for (const e of outline(keys)) g.lineBetween(e.x1 * TILE, e.y1 * TILE, e.x2 * TILE, e.y2 * TILE);
  }

  // -------------------------------------------------------------------- cursor

  /** Corner brackets, drawn about (0,0); the graphics object moves to the cursor's square. */
  private drawCursorShape(): void {
    const g = this.cursor;
    const r = TILE / 2 - 1, l = 13;
    g.clear();
    for (const [w, c] of [[6, 0x1c2342], [3, 0xffe066]] as const) {
      g.lineStyle(w, c, 1);
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        g.beginPath();
        g.moveTo(sx * r, sy * (r - l));
        g.lineTo(sx * r, sy * r);
        g.lineTo(sx * (r - l), sy * r);
        g.strokePath();
      }
    }
  }

  /** Put the cursor on a square; it glides there unless told to jump. Null hides it. */
  private setCursor(p: Pos | null, jump = false): void {
    if (!p || !this.hero()) {
      this.cursorAt = null;
      this.cursor.setVisible(false);
      return;
    }
    const x = p.x * TILE + TILE / 2, y = p.y * TILE + TILE / 2;
    const was = this.cursorAt;
    this.cursorAt = { x: p.x, y: p.y };
    this.cursor.setVisible(true);
    if (jump || !was || this.reducedMotion()) {
      this.cursorGlide?.stop();
      this.cursor.setPosition(x, y);
    } else if (was.x !== p.x || was.y !== p.y) {
      this.cursorGlide?.stop();
      this.cursorGlide = this.tweens.add({ targets: this.cursor, x, y, duration: 70, ease: 'Sine.easeOut' });
    }
  }

  private reducedMotion(): boolean {
    return document.documentElement.dataset.motion === 'reduced' || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  /** Keyboard play in battle: arrows or WASD move the cursor, Enter acts on its square, Esc cancels or undoes (D-254, D-262). */
  private onKey(e: KeyboardEvent): void {
    // ] picks the next action, [ the one before. Tab stays with the page, so keyboard users can reach the HUD.
    if ((e.key === ']' || e.key === '[') && this.hero() && !this.busy && !this.hooks.blocked?.()) {
      e.preventDefault();
      this.cycleAct(e.key === '[' ? -1 : 1);
      return;
    }
    const k = cursorKey(e.key);
    if (!k || e.altKey || e.ctrlKey || e.metaKey) return;
    // A window or talk over the battle, or a focused page control, takes the key itself.
    if (this.hooks.blocked?.()) return;
    const ae = document.activeElement;
    if (ae instanceof HTMLElement && ae !== document.body && ae.tagName !== 'CANVAS' && (k === 'act' || ae.matches('input, textarea, select'))) return;
    if (!this.hero()) {
      if (k === 'act' && this.busy) this.speedUp();
      return;
    }
    e.preventDefault();
    this.cursorCmd(k);
  }

  /** One cursor command, from a key or the on-screen pad: move the cursor a square, act on its square, or step back. */
  private cursorCmd(k: CursorKey | 'act' | 'cancel'): void {
    const u = this.hero();
    if (!u) {
      if (k === 'act') this.speedUp();
      return;
    }
    if (k === 'cancel') return this.cancel();
    const at = this.cursorAt ?? u.pos;
    if (k === 'act') {
      // A (or Enter) on the hero's own square, with nothing to do there: the next weapon, spell or flask (D-262).
      if (samePos(at, u.pos) && !this.plan && !this.busy && !this.planFor(u, at)) return this.cycleAct(1);
      return this.tapTile(at);
    }
    // The cursor only points (D-264): A on a square previews the direct route there. A drag from the hero draws a route.
    const next = cursorStep(at, k, this.battle.map.width, this.battle.map.height);
    this.setCursor(next);
    this.hoverTile(next);
    this.keepInView(next);
  }

  /**
   * The cursor or a drag moved to square t: grow the drawn route (D-261). Back onto the route cuts the loop; a route
   * longer than a double move starts over from the hero.
   */
  private trace(u: Unit, t: Pos): void {
    if (this.mode === 'withdraw' || !this.battle.canMove(u)) {
      this.trail = null;
      return;
    }
    const from = this.trail && samePos(this.trail[0], u.pos) ? this.trail : [u.pos];
    const next = extendTrail(from, t);
    this.trail = next.length - 1 > this.battle.speedSquares(u) * 2 ? extendTrail([u.pos], t) : next;
    this.drawOverlay();
  }

  /** The pad's cross is held: step once, then again while held (the field's walk pace). */
  private padDir(d: Facing | null): void {
    if (this.padTimer) clearTimeout(this.padTimer);
    this.padTimer = 0;
    if (!d) return;
    this.cursorCmd(d);
    const again = (ms: number): void => {
      this.padTimer = window.setTimeout(() => {
        if (!this.sys.isActive()) return;
        this.cursorCmd(d);
        again(150);
      }, ms);
    };
    again(340);
  }

  /**
   * B and Esc: cancel or undo, never a change of action (D-262). Drop the preview or the drawn route, leave withdraw,
   * hide a danger area; with none of these, undo the last command this turn, like the Undo button.
   */
  private cancel(): void {
    if (this.busy) return;
    const u = this.hero();
    const step = backStep({ preview: !!this.plan, route: !!this.trail, withdraw: this.mode === 'withdraw', danger: !!this.dangerOf, canUndo: this.battle.canUndo() });
    if (step === 'undo') return this.undo();
    if (step === 'none') {
      this.note = 'Nothing to undo this turn.';
      this.refreshHud();
      return;
    }
    if (step === 'clear') {
      this.plan = null;
      this.trail = null;
      if (u) this.setCursor(u.pos);
    } else if (step === 'leaveWithdraw') this.mode = 'move';
    else this.dangerOf = null;
    this.note = '';
    this.emit('battle:cancel');
    this.drawOverlay();
    this.refreshHud();
  }

  /** Pan (not zoom) so a square shows, when the player moved the cursor off the edge of a zoomed map. */
  private keepInView(p: Pos): void {
    const cam = this.cameras.main;
    const v = cam.worldView;
    const m = this.proj.cell.h * 0.6;
    const { x: cx, y: cy } = this.proj.center(p);
    let sx = cam.scrollX, sy = cam.scrollY;
    if (cx - m < v.x) sx -= v.x - (cx - m);
    else if (cx + m > v.right) sx += cx + m - v.right;
    if (cy - m < v.y) sy -= v.y - (cy - m);
    else if (cy + m > v.bottom) sy += cy + m - v.bottom;
    sx = clampAxis(sx, cam.zoom, cam.width, this.mapW());
    sy = clampAxis(sy, cam.zoom, cam.height, this.mapH());
    if (sx === cam.scrollX && sy === cam.scrollY) return;
    this.tweens.killTweensOf(cam);
    this.tweens.add({ targets: cam, scrollX: sx, scrollY: sy, duration: 160, ease: 'Sine.easeOut' });
  }

  // ---------------------------------------------------------------------- HUD

  /** Simple or Expanded fight menu: the Fight menu setting (hooks.view); the plain prototype keeps it for the page. */
  private expanded = false;

  /**
   * The View button and the pad's Start (D-264). While a move preview provokes and a route round exists, it is
   * Go round; on that route it is Direct; else it switches the Simple and the Expanded fight menu (D-257).
   */
  private pressView(): void {
    const u = this.hero();
    const pl = this.plan;
    if (u && pl) {
      const alt = goRoundPlan(this.battle, u, pl);
      const back = pl.kind === 'move' && pl.goRound ? this.planFor(u, pl.to) : null;
      if (alt || back) {
        this.plan = alt ?? back;
        this.trail = null;
        this.note = '';
        this.emit(alt ? 'battle:go-round' : 'battle:direct');
        this.drawOverlay();
        this.refreshHud();
        return;
      }
    }
    this.toggleView();
  }

  /** " (Start)" after a button name on a touch screen, where the pad's Start presses it too. */
  private padHint(button: string): string {
    return typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches ? '' : ` (${button})`;
  }

  /** Switch between the Simple and the Expanded fight menu (D-257). */
  private toggleView(): void {
    this.expanded = !this.expanded;
    this.hooks.view?.set(this.expanded);
    this.emit('battle:view');
    this.refreshHud();
  }

  /** The action the next tap on a foe or a square uses: the weapon, the spell or the flask on the action bar. */
  private currentAct(u: Unit): Act {
    if (this.mode === 'spell') {
      const id = this.currentSpell(u);
      if (id) return { kind: 'spell', id };
    }
    if (this.mode === 'throw') return { kind: 'flask' };
    return { kind: 'weapon', index: this.weapon.get(u.id) ?? 0, power: this.powerOn.has(u.id) };
  }

  /** The action bar: pick the next action (step -1: the one before). The planned target stays when it can. */
  private cycleAct(step: number): void {
    const u = this.hero();
    if (!u) return;
    const next = nextAct(heroActs(this.battle, u), this.currentAct(u), step);
    if (!next) return;
    const target = this.plan?.kind === 'attack' ? this.battle.unit(this.plan.target).pos : this.plan?.kind === 'cast' || this.plan?.kind === 'throw' ? this.plan.at : null;
    if (next.kind === 'weapon') {
      this.weapon.set(u.id, next.index);
      if (next.power) this.powerOn.add(u.id);
      else this.powerOn.delete(u.id);
      if (this.mode === 'spell' || this.mode === 'throw') this.mode = 'move';
    } else if (next.kind === 'spell') {
      const ready = (u.spells ?? []).filter((s) => s.uses > 0);
      this.spellPick.set(u.id, Math.max(0, ready.findIndex((s) => s.id === next.id)));
      this.mode = 'spell';
    } else this.mode = 'throw';
    this.plan = target ? this.planFor(u, target) : this.plan && 'path' in this.plan && this.mode !== 'withdraw' ? this.planFor(u, this.plan.to) : null;
    this.note = '';
    this.emit('battle:act');
    this.drawOverlay();
    this.refreshHud();
  }

  /** A unit as the HUD shows it. */
  private hudUnit(u: Unit): HudUnit {
    const st: string[] = [];
    if (u.flatFooted) st.push('Flat-footed');
    if (u.paralyzedRounds > 0) st.push(`Paralyzed ${u.paralyzedRounds} rd`);
    if (u.prone) st.push('Prone');
    if (u.stuck) st.push('Stuck in web');
    else if (u.entangled) st.push('Entangled');
    if (u.burning) st.push('Burning');
    if (u.damageReduction) st.push(`DR ${u.damageReduction}/-`);
    if (u.vulnerableToFire) st.push('Fire hurts it more');
    if (u.despair) st.push(`Despair: Will DC ${u.despair.dc}`);
    const look = this.looks[u.id];
    return {
      id: u.id,
      name: u.name,
      short: u.short,
      label: u.label,
      side: u.side,
      hp: Math.max(0, u.hp),
      maxHp: u.maxHp,
      ac: u.ac,
      speedFt: u.speedFt,
      statuses: st,
      art: u.art && this.textures.exists(`por-${u.art}`) ? u.art : undefined,
      figure: this.figureId(u),
      look: look ? { color: look.color, shape: look.shape } : undefined,
    };
  }

  /** Tell the host's HUD everything it shows (BattleHooks.hud). Also ends the battle when it is over. */
  private refreshHud(): void {
    const b = this.battle;
    const u = b.current();
    const out = b.outcome();
    if (out && !this.ended) {
      this.ended = true;
      this.setBob(null);
      this.setCursor(null);
      this.banner(out === 'haterades' ? 'Victory' : 'Defeat', out === 'haterades' ? 'The field is yours' : 'The party falls back', out === 'haterades' ? 'win' : 'lose');
      this.emit(out === 'haterades' ? 'battle:won' : 'battle:lost');
      if (this.hooks.end) this.time.delayedCall(this.ms(1400), () => this.hooks.end?.(out, b));
    }
    if (!this.hooks.hud) return;
    const hero = this.hero();
    const bud = b.budget;
    const a = hero ? this.selectedAttack(hero) : null;
    const pv = this.plan;
    const goRound = hero && pv ? goRoundPlan(b, hero, pv) : null;
    const onRound = pv?.kind === 'move' && !!pv.goRound;
    const acts = hero ? heroActs(b, hero) : [];
    const cur = hero ? this.currentAct(hero) : null;
    const fullOk = !!hero && !!a && this.mode === 'move' && b.canFullAttack(hero) && b.fullAttackHelps(hero, a);
    const over = !!out && !this.hooks.end;
    const next = over ? nextFight(this.fight, out) : this.fight;
    const btn = (enabled: boolean, label: string, active = false): HudButton => ({ enabled: enabled && !this.busy, label, active });
    const provokes = !!hero && this.planProvokes(hero);
    this.hooks.hud({
      round: b.round,
      banner: out ? (out === 'haterades' ? `${this.sideName} win` : `${this.sideName} fall`) : `Round ${b.round} · ${u.short}'s turn`,
      outcome: out,
      busy: this.busy,
      playerTurn: !!hero,
      mode: this.mode,
      expanded: this.expanded,
      avoidAoO: this.avoid,
      shown: this.hudUnit(pv?.kind === 'attack' ? b.unit(pv.target) : u),
      current: this.hudUnit(u),
      budget: hero
        ? { standard: bud.standard && !bud.fullRound, move: (bud.move || bud.standard) && !bud.fullRound && !bud.stepped, step: b.canStep(hero) }
        : null,
      panel: this.panel(hero),
      acts: hero ? acts.map((x) => actParts(hero, x)) : [],
      actIndex: cur ? Math.max(0, acts.findIndex((x) => sameAct(x, cur))) : 0,
      plan: pv ? { kind: pv.kind, provokes } : null,
      buttons: {
        view: btn(!!hero, goRound ? 'Go round' : onRound ? 'Direct' : this.expanded ? 'Simple' : 'Detailed', this.expanded || !!goRound),
        act: btn(!!hero && acts.length > 1, hero && cur ? actLabel(hero, cur, true) : 'Enemy turn', !!hero && cur?.kind !== 'weapon'),
        withdraw: btn(!!hero && b.canWithdraw(hero), 'Withdraw', this.mode === 'withdraw'),
        full: btn(fullOk, `Full attack: ${fullOk && this.fullAttack ? 'on' : 'off'}`, fullOk && this.fullAttack),
        rise: btn(!!hero && ((hero.prone && !hero.stuck) || (hero.stuck && b.canFullAttack(hero))), hero?.stuck ? 'Break free' : 'Stand up'),
        avoid: btn(!!hero, `Avoid AoO: ${this.avoid ? 'on' : 'off'}`, this.avoid),
        undo: btn(!!hero && b.canUndo(), 'Undo'),
        confirm: btn(!!hero && !!pv, provokes ? 'Confirm: provokes' : 'Confirm', !!pv),
        end: { enabled: (!!hero && !this.busy) || over, label: over ? (next === this.fight ? 'Play again' : 'Next fight') : 'End turn', active: over },
        auto: btn(!!hero && !b.canUndo(), 'Auto turn'),
      },
      log: b.log.filter((l) => !l.text.startsWith('Round ')).slice(-6).map((l) => l.text),
    });
  }

  /** The HUD's buttons and keys: the same paths the old Phaser buttons took. */
  command(c: HudCommand): void {
    if (c === 'zoomIn') return this.zoomBy(1.25);
    if (c === 'zoomOut') return this.zoomBy(1 / 1.25);
    if (c === 'zoomFit') return this.zoomBy(0.01);
    if (c === 'end' && this.battle.outcome() && !this.hooks.end) return this.endPlayerTurn();
    if (this.busy || !this.hero()) return;
    switch (c) {
      case 'view': return this.pressView();
      case 'act': return this.cycleAct(1);
      case 'actPrev': return this.cycleAct(-1);
      case 'withdraw': return this.setMode('withdraw');
      case 'full': return this.toggleFull();
      case 'rise': return this.riseOrBreak();
      case 'avoid': return this.toggleAvoid();
      case 'undo': return this.undo();
      case 'confirm': return this.confirm();
      case 'end': return this.endPlayerTurn();
      case 'auto': return this.autoTurn();
      case 'cancel': return this.cursorCmd('cancel');
    }
  }

  /** Pick an action from the HUD's list directly (the act menu), by its place in HudState.acts. */
  selectAct(index: number): void {
    const u = this.hero();
    if (!u || this.busy) return;
    const acts = heroActs(this.battle, u);
    const cur = this.currentAct(u);
    const at = acts.findIndex((x) => sameAct(x, cur));
    if (index < 0 || index >= acts.length || index === at) return;
    this.cycleAct(index - Math.max(0, at));
  }

  /**
   * Run fn once when the scene stops or is removed. The game removes a finished battle (scene.remove), which
   * fires DESTROY and not SHUTDOWN, so both count: the pad, the keys and the resize listener go back either way.
   */
  private onGone(fn: () => void): void {
    let done = false;
    const once = (): void => {
      if (done) return;
      done = true;
      fn();
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, once);
    this.events.once(Phaser.Scenes.Events.DESTROY, once);
  }

  /**
   * The figure id for a unit: the hero's own (picked on the new-party page), else the Haterade's or foe's
   * by art slug, id or race. Null for an old custom hero with no figure (they keep their shape token).
   */
  private figureId(u: Unit): string | null {
    const own = this.looks[u.id]?.sprite;
    if (own) return own;
    if (u.side === 'haterades' && this.looks[u.id] && !u.art) return null;
    return unitFigure(u);
  }

  /** A hero's token look: from the party (init data), or a steady colour picked from the unit id. */
  private lookOf(u: Unit): { color: number; shape: string } {
    const l = this.looks[u.id];
    const parsed = l ? Phaser.Display.Color.HexStringToColor(l.color).color : NaN;
    if (l && Number.isFinite(parsed)) return { color: parsed, shape: l.shape };
    let hsh = 0;
    for (const ch of u.id) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
    return { color: HERO_COLORS[hsh % HERO_COLORS.length], shape: 'circle' };
  }

  /** Does the planned action provoke an attack of opportunity? The Confirm button says so too. */
  private planProvokes(u: Unit): boolean {
    const b = this.battle;
    const pl = this.plan;
    if (!pl) return false;
    if ('path' in pl) return pl.provokers.length > 0;
    if (pl.kind === 'attack') {
      if (pl.approach?.provokers.length) return true;
      return u.attacks[pl.weapon].mode !== 'melee' && this.fromSquare(u, pl, () => b.provokersHere(u).length > 0);
    }
    if (pl.kind === 'cast') return !this.avoid && b.provokersHere(u).length > 0;
    if (pl.kind === 'throw' || pl.kind === 'standUp') return b.provokersHere(u).length > 0;
    return false;
  }

  /** The right-hand panel: what the pending command does, or how to use the current mode. */
  private panel(u: Unit | null): HudState['panel'] {
    const b = this.battle;
    const V = pointVerb(typeof matchMedia === 'function' && matchMedia('(pointer: fine)').matches);
    let title = '';
    const lines: string[] = [];
    const warn: string[] = [];
    const names = (ids: string[]) => ids.map((id) => b.unit(id).short).join(', ');
    const pl = this.plan;
    if (!u) {
      const out = b.outcome();
      if (!out) {
        title = 'Enemy turn';
        if (this.busy) lines.push(this.rush ? 'Speeding up…' : `${V} the map${matchMedia('(pointer: fine)').matches ? ' or press Enter' : ' or press A'} to speed up.`);
      }
      else if (this.hooks.end) title = 'Battle over.';
      else {
        title = `${FIGHTS[this.fight].name}: ${out === 'haterades' ? 'the Haterades win' : 'the Haterades fall'}`;
        lines.push(nextFight(this.fight, out) === this.fight ? `${V} Play again for a new seed.` : `Next: ${FIGHTS[nextFight(this.fight, out)].name}. ${V} the button to start it.`);
      }
    } else if (pl?.kind === 'attack') {
      const t = b.unit(pl.target);
      const a = u.attacks[pl.weapon];
      const full = plansFullAttack(b, u, pl, this.fullAttack);
      const power = this.attackPower(u, pl);
      const f = this.fromSquare(u, pl, () => b.forecast(u, t, a, full, power));
      title = `${a.name}${full ? ` full attack x${f.attacks}` : ''} → ${t.short}`;
      lines.push(`${f.odds}${f.attacks > 1 ? ' each' : ''} · damage ${f.min}-${f.max}`);
      if (pl.approach) {
        lines.push(pl.approach.kind === 'step' ? 'First a 5-foot step next to it (never provokes).' : `First move ${pl.approach.feet} ft. next to it. No full attack after a move.`);
        if (pl.approach.provokers.length) warn.push(`The walk provokes attacks of opportunity: ${names(pl.approach.provokers)}`);
      }
      if (this.powerOn.has(u.id) && b.powerAttackMax(u, a) > 0) {
        lines.push(power > 0
          ? `Power Attack ${power}: -${power} to hit, +${power * (a.twoHanded ? 2 : 1)} damage (the best trade against this foe)`
          : 'Power Attack: no trade helps against this foe, so none is taken');
      }
      lines.push(`d20 ${f.mods.map((m, i) => (i === 0 ? sgn(m.value) : `${sgn(m.value)} ${m.label.toLowerCase()}`)).join(' ')} vs AC ${f.ac}`);
      const acx = f.acMods.slice(1).map((m) => `${sgn(m.value)} ${m.label.toLowerCase()}`);
      if (acx.length) lines.push(`AC ${acx.join(', ')}`);
      if (f.concealment) lines.push(`${f.concealment}% miss chance (undergrowth)`);
      lines.push(t.type === 'undead' ? 'Undead: no crits, no sneak attack' : `Crit ${f.critText}${f.sneak ? ' · sneak attack' : ''}`);
      if (f.provokes.length) warn.push(`Provokes attacks of opportunity: ${names(f.provokes)}`);
    } else if (pl && 'path' in pl) {
      title = pl.kind === 'step' ? '5-foot step' : pl.kind === 'withdraw' ? `Withdraw ${pl.feet} ft.` : pl.kind === 'move' && pl.mid ? `Double move ${pl.feet} ft.` : `Move ${pl.feet} ft.`;
      // Route picking (D-261): say whose route it is and how to change it, first, so the Simple view keeps it.
      const alt = goRoundPlan(b, u, pl);
      if (pl.kind === 'move' && pl.goRound) lines.push(`Going round${pl.provokers.length ? '' : ': no attacks of opportunity'}. Direct${this.padHint('Start')} takes the shortest route.`);
      else if (alt && alt.kind === 'move') {
        const cost = alt.mid && !(pl.kind === 'move' && pl.mid) ? ', a double move (no attack after)' : '';
        lines.push(`Go round${this.padHint('Start')}: ${alt.feet} ft.${cost}, ${alt.provokers.length ? `provokes ${names(alt.provokers)}` : 'no attacks of opportunity'}. Or confirm to take the risk.`);
      } else if (pl.kind === 'move' && !pl.mid) lines.push(pl.route ? 'Your route. Drag from the hero again to change it.' : 'The shortest route. Drag from the hero to pick another.');
      if (pl.kind === 'move' && pl.mid) lines.push('Uses the standard action: no attack after it.');
      if (pl.kind === 'withdraw') lines.push('Whole turn. Leaving the start square provokes nothing.');
      if (pl.kind === 'step') lines.push('Never provokes. Attack or full attack after it.');
      const why = pl.kind === 'move' && pl.feet === 5 && pl.provokers.length ? noStepReason(b, u, pl.to) : '';
      if (why) lines.push(why);
      const f = pl.path.slice(1).map((p) => b.field(p));
      if (f.some((x) => x.fire)) warn.push('Path enters fire: 1d6 fire damage per square');
      if (f.some((x) => x.grease)) warn.push('Grease: Reflex save or fall prone and stop');
      if (f.some((x) => x.web)) warn.push('Web: Reflex save or stuck');
      if (pl.provokers.length) warn.push(`Provokes attacks of opportunity: ${names(pl.provokers)}`);
    } else if (pl?.kind === 'cast') {
      const s = SPELLS[pl.spell];
      title = `${s.name} (${s.area})`;
      const hit = pl.area.map((p) => b.unitAt(p)).filter((x): x is Unit => !!x);
      if (pl.spell === 'magicMissile') lines.push('2 missiles, 1d4+1 force each, no attack roll');
      else lines.push(`Caught: ${hit.length ? hit.map((x) => x.short).join(', ') : 'nobody yet'}`);
      if (hit.some((x) => x.side === u.side)) warn.push('Your own allies are in the area');
      const pv = b.provokersHere(u);
      if (pv.length && this.avoid) {
        const d = b.defensiveCast(u, pl.spell);
        lines.push(`Cast defensively: Concentration ${sgn(d.bonus)}${d.feat ? ' (Combat Casting +4)' : ''} vs DC ${d.dc}, ${d.pct}% to keep the spell`);
        warn.push('A failed check loses the spell. No attacks of opportunity.');
      } else if (pv.length) warn.push(`Casting provokes: ${names(pv)}. A hit forces a Concentration check. Avoid AoO on: cast defensively.`);
    } else if (pl?.kind === 'throw') {
      const t = b.unitAt(pl.at);
      title = `Alchemist's fire at ${t ? t.short : 'the square'}`;
      lines.push('Ranged touch attack. Hit: 1d6 fire now and 1d6 next turn.');
      lines.push('Splash: 1 fire damage to every creature next to it.');
      if (b.map.terrain(pl.at).flammable) warn.push('The square will catch fire');
      const pv = b.provokersHere(u);
      if (pv.length) warn.push(`Throwing provokes: ${names(pv)}`);
    } else if (pl?.kind === 'door') {
      title = b.map.terrain(pl.at).door === 'closed' ? 'Open the door' : 'Close the door';
      lines.push('Move action. Provokes nothing.');
    } else if (pl?.kind === 'smash') {
      const o = b.map.terrain(pl.at).object!;
      title = `Smash the ${b.map.terrain(pl.at).name.toLowerCase()}`;
      lines.push(`Standard action. AC ${o.ac}, hardness ${o.hardness}, ${b.objectHp.get(key(pl.at)) ?? o.hp}/${o.hp} hp left.`);
    } else if (pl?.kind === 'standUp') {
      title = 'Stand up';
      lines.push('Move action.');
      const pv = b.provokersHere(u);
      if (pv.length) warn.push(`Standing up provokes: ${names(pv)}`);
    } else if (pl?.kind === 'breakFree') {
      title = 'Break free of the web';
      lines.push(`Full round. Strength check d20 ${sgn(u.strMod)} vs DC 20.`);
    } else if (this.mode === 'move') {
      title = b.canMove(u) || b.canStep(u) ? `${V} a white dot to move, or a red foe to attack` : `${V} a red foe to attack, or end the turn`;
      // The map key shows in round 1 only; after that the board speaks for itself and the panel stays quiet (D-256).
      // The Encyclopedia's map colours entry keeps the full key.
      if (b.round <= 1) {
        lines.push('The action box shows what a tap on a foe uses. Pick another there.');
        if (b.canMove(u)) lines.push('Moves take the shortest route. Drag from your hero to draw your own.');
        if (b.canStep(u)) lines.push('Cyan edge: a 5-foot step. It never provokes.');
        if (b.canMove(u) || b.canStep(u)) lines.push('A foe out of reach: you walk up to it, then attack.');
        if (b.canMove(u)) lines.push('White dot: you can walk there and still act.');
        if (this.doubles.size) lines.push('Pale ring: double move (no attack after it).');
        lines.push('Orange flag: leaving that square provokes.');
        lines.push(`${V} a door or palisade next to you to open or smash it.`);
        if (V === 'Click') lines.push('Keys: arrows move the cursor, Enter picks, Esc cancels or undoes, [ and ] switch the action.');
      }
    } else if (this.mode === 'withdraw') {
      title = `${V} a purple square to withdraw (whole turn)`;
    } else if (this.mode === 'spell') {
      const sp = this.currentSpell(u) ?? 'grease';
      title = sp === 'magicMissile' ? `${V} a foe to cast Magic Missile` : `${V} where to cast ${SPELLS[sp].name}`;
      lines.push(`Yellow: in range and sight. A foe next to you counts. ${V} an open square to move first.`);
    } else if (this.mode === 'throw') {
      title = `${V} a square within 50 ft. for the flask`;
      lines.push(`${V} an open square out of range to move first.`);
    }
    // Simple view: the plan's headline numbers only; Expanded shows every modifier (D-257).
    if (pl && !this.expanded) lines.splice(1);
    if (this.note) {
      warn.unshift(this.note);
    }
    if (pl) lines.splice(Math.min(1, lines.length), 0, `${V} again or press Confirm.`);
    return { title, warn, lines };
  }

  // -------------------------------------------------------------------- input

  private onDown(p: Phaser.Input.Pointer): void {
    const pts = [this.input.pointer1, this.input.pointer2].filter((q) => q.isDown);
    if (pts.length === 2) {
      this.pinch = { dist: Phaser.Math.Distance.Between(pts[0].x, pts[0].y, pts[1].x, pts[1].y), zoom: this.cameras.main.zoom };
      if (this.drag) this.drag.moved = true;
      return;
    }
    const hero = this.busy ? null : this.hero();
    const t0 = this.tileAt(p);
    if (hero && t0 && samePos(t0, hero.pos) && this.mode !== 'withdraw' && this.battle.canMove(hero)) {
      // A drag that starts on the hero draws its route (D-261); the camera stays put.
      this.routeDrag = true;
      this.trail = [{ ...hero.pos }];
      return;
    }
    if (this.inMap(p)) {
      this.tweens.killTweensOf(this.cameras.main); // the player takes the camera
      this.drag = { x: p.x, y: p.y, sx: this.cameras.main.scrollX, sy: this.cameras.main.scrollY, moved: false };
    }
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (this.pinch) {
      const pts = [this.input.pointer1, this.input.pointer2];
      if (pts[0].isDown && pts[1].isDown) {
        const d = Phaser.Math.Distance.Between(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
        const mx = (pts[0].x + pts[1].x) / 2, my = (pts[0].y + pts[1].y) / 2;
        this.zoomAt(mx, my, (this.pinch.zoom * d) / this.pinch.dist / this.cameras.main.zoom);
      }
      return;
    }
    if (this.routeDrag && p.isDown) {
      const u = this.hero();
      const t = this.tileAt(p);
      const end = this.trail?.[this.trail.length - 1];
      if (u && t && (!end || !samePos(end, t))) {
        this.trace(u, t);
        this.setCursor(t);
        this.hoverTile(t);
      }
      return;
    }
    if (this.drag && p.isDown) {
      const dx = p.x - this.drag.x, dy = p.y - this.drag.y;
      if (!this.drag.moved && Math.hypot(dx, dy) > 10) this.drag.moved = true;
      if (this.drag.moved) {
        const cam = this.cameras.main;
        cam.scrollX = this.drag.sx - dx / cam.zoom;
        cam.scrollY = this.drag.sy - dy / cam.zoom;
        this.clampScroll();
      }
      return;
    }
    this.hover(p);
  }

  private onUp(p: Phaser.Input.Pointer): void {
    if (this.routeDrag) {
      this.routeDrag = false;
      const end = this.trail && this.trail.length > 1 ? this.trail[this.trail.length - 1] : null;
      // The finger lifts at the end of a drawn route: preview the move along it (a tap there, or A, confirms).
      if (end) {
        this.tapTile(end);
        return;
      }
    }
    const wasDrag = this.drag?.moved || !!this.pinch;
    if (!this.input.pointer1.isDown && !this.input.pointer2.isDown) {
      this.pinch = null;
      this.drag = null;
    }
    if (wasDrag) return;
    this.hover(p);
    this.onTap(p);
  }

  private tileAt(p: Phaser.Input.Pointer): Pos | null {
    if (!this.inMap(p)) return null;
    const w = this.gameToWorld(p.x, p.y);
    const t = this.proj.pick(w.x, w.y);
    return this.battle.map.inBounds(t) ? t : null;
  }

  private hover(p: Phaser.Input.Pointer): void {
    const t = this.tileAt(p);
    if (!t) return;
    // The cursor follows a mouse; a finger has no hover, so on touch it moves with taps only.
    if (!p.wasTouch) this.setCursor(t);
    this.hoverTile(t);
  }

  /** The terrain line for a square (under the mouse or the keyboard cursor). */
  private hoverTile(t: Pos): void {
    const b = this.battle;
    const ter = b.map.terrain(t);
    const bits = [ter.name];
    if (!ter.passable) bits.push('impassable');
    else if (ter.cost > 1) bits.push(`costs ${ter.cost} squares`);
    if (ter.concealment) bits.push(`${ter.concealment}% concealment`);
    if (ter.high) bits.push('+1 melee from higher ground');
    const f = b.field(t);
    if (f.grease) bits.push('grease');
    if (f.web) bits.push('web');
    if (f.fire) bits.push(`fire (${f.fire.rounds} rd)`);
    const hero = this.hero();
    const thr = hero ? b.threatened(hero.side).get(key(t)) : undefined;
    if (thr) bits.push(`threatened by ${thr.map((id) => b.unit(id).short).join(', ')}`);
    const text = bits.join(', ');
    if (text !== this.hoverText) {
      this.hoverText = text;
      this.hooks.hover?.(this.hoverText);
    }
  }

  private samePlan(a: Plan, b: Plan): boolean {
    // A second tap on the end of a Go round preview confirms it (D-264), not the direct route there.
    if (a.kind === 'move' && b.kind === 'move' && b.goRound && samePos(a.to, b.to)) return true;
    return JSON.stringify(a) === JSON.stringify(b);
  }

  private onTap(p: Phaser.Input.Pointer): void {
    const t = this.tileAt(p);
    if (t) this.tapTile(t, p);
  }

  /** A tap, a click or Enter on a square: preview what it would do, or confirm the same preview. */
  private tapTile(t: Pos, p?: Phaser.Input.Pointer): void {
    const u = this.hero();
    if (!u) return;
    this.setCursor(t);
    const next = this.planFor(u, t) ?? (p ? this.nearbyPlan(u, p) : null);
    this.note = '';
    if (next && this.plan && this.samePlan(next, this.plan)) {
      this.confirm();
      return;
    }
    this.plan = next;
    // A tap away from the drawn route: further d-pad steps go on from the route the game picked to that square.
    const end = this.trail?.[this.trail.length - 1];
    if (!end || !samePos(end, t)) this.trail = next && 'path' in next && next.kind !== 'withdraw' ? next.path.map((q) => ({ ...q })) : null;
    if (next) {
      this.clearFloaters();
      this.emit('battle:previewed');
      if ('provokers' in next && next.provokers.length) this.emit('battle:aoo-warned');
    }
    const there = next ? null : this.battle.unitAt(t);
    const foe = there && there.side !== u.side && !there.down ? there : null;
    // A tap on a foe out of reach shades where it can strike next turn; a second tap, or a tap elsewhere, clears it.
    this.dangerOf = foe && this.dangerOf !== foe.id ? foe.id : null;
    if (foe) {
      this.note = noAttackReason(this.battle, u, foe, this.tapOptions(u));
      if (this.dangerOf) {
        this.note += this.dangerEverywhere(foe)
          ? ` ${foe.short} can strike almost anywhere on this field next turn, so no square is safe from it.`
          : ` Pink squares: where ${foe.short} can strike next turn.`;
      }
    }
    this.drawOverlay();
    this.refreshHud();
  }

  /**
   * Bigger tap targets: a tap that misses every option, on an empty square, picks the move square
   * whose center is nearest the finger, if one is within three quarters of a square.
   */
  private nearbyPlan(u: Unit, p: Phaser.Input.Pointer): Plan | null {
    const w = this.gameToWorld(p.x, p.y);
    const t = this.proj.pick(w.x, w.y);
    // Distances in square space, so the isometric board counts the same as the square one.
    const s = this.proj.unproject(w.x, w.y);
    if (this.battle.unitAt(t) || (this.mode !== 'move' && this.mode !== 'withdraw')) return null;
    let best: { plan: Plan; d: number } | null = null;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const q = { x: t.x + dx, y: t.y + dy };
        if ((!dx && !dy) || !this.battle.map.inBounds(q) || this.battle.unitAt(q)) continue;
        const d = Math.hypot(s.x - (q.x + 0.5) * TILE, s.y - (q.y + 0.5) * TILE);
        if (d > TILE * 0.75 || (best && d >= best.d)) continue;
        const plan = this.planFor(u, q);
        if (plan && 'path' in plan) best = { plan, d };
      }
    }
    return best?.plan ?? null;
  }

  /** What a tap on square t would do in the current mode (tapPlan.ts). */
  private planFor(u: Unit, t: Pos): Plan | null {
    return planTap(this.battle, u, t, this.tapOptions(u));
  }

  private tapOptions(u: Unit) {
    return {
      mode: this.mode, weapon: this.weapon.get(u.id) ?? 0, avoid: this.avoid, spell: this.currentSpell(u),
      moves: this.moves, doubles: this.doubles, steps: this.steps, withdraws: this.withdraws, trail: this.trail,
    };
  }

  /** Pick a mode; picking the mode already on goes back to moving and attacking. */
  private setMode(m: Mode): void {
    this.mode = this.mode === m ? 'move' : m;
    this.plan = null;
    this.note = '';
    this.drawOverlay();
    this.refreshHud();
  }

  private selectedAttack(u: Unit): Attack {
    return u.attacks[this.weapon.get(u.id) ?? 0];
  }

  private currentSpell(u: Unit): SpellId | undefined {
    const ready = (u.spells ?? []).filter((s) => s.uses > 0);
    if (!ready.length) return undefined;
    return ready[(this.spellPick.get(u.id) ?? 0) % ready.length].id;
  }

  /** Power Attack points for a planned attack: the best trade when the hero chose Power Attack, else 0. */
  private plannedPower(u: Unit, t: Unit, a: Attack, full: boolean): number {
    return this.powerOn.has(u.id) ? this.battle.bestPower(u, t, a, full) : 0;
  }

  /** Optional: plan routes that dodge attacks of opportunity where a route exists. Off: the shortest route, with a warning. */
  private toggleAvoid(): void {
    this.avoid = !this.avoid;
    // Keep the planned target and plan the route again with the new setting.
    const pl = this.plan;
    const u = this.hero();
    this.refreshOptions();
    if (pl && u && 'path' in pl) this.plan = this.planFor(u, pl.to);
    if (pl && u && pl.kind === 'attack') this.plan = this.planFor(u, this.battle.unit(pl.target).pos);
    this.drawOverlay();
    this.refreshHud();
  }

  private toggleFull(): void {
    this.fullAttack = !this.fullAttack;
    this.refreshHud();
  }

  private riseOrBreak(): void {
    const u = this.battle.current();
    this.plan = u.stuck ? { kind: 'breakFree' } : { kind: 'standUp' };
    this.drawOverlay();
    this.refreshHud();
  }

  private confirm(): void {
    const pl = this.plan;
    const u = this.hero();
    if (!pl || !u) return;
    if (pl.kind === 'cast') this.lastAct.set(u.id, 'spell');
    else if (pl.kind === 'attack') this.lastAct.set(u.id, 'weapon');
    this.plan = null;
    this.note = '';
    const power = pl.kind === 'attack' ? this.attackPower(u, pl) : 0;
    const cmds = planCommands(this.battle, u, pl, { avoid: this.avoid, full: this.fullAttack, power });
    this.emit(pl.kind === 'attack' ? 'battle:attacked' : 'path' in pl ? 'battle:moved' : `battle:${pl.kind}`);
    void this.run(cmds, 'path' in pl || (pl.kind === 'attack' && !!pl.approach));
  }

  /** Power Attack points for an attack plan, worked out from the square the hero attacks from. */
  private attackPower(u: Unit, pl: Extract<Plan, { kind: 'attack' }>): number {
    return this.fromSquare(u, pl, () => this.plannedPower(u, this.battle.unit(pl.target), u.attacks[pl.weapon], plansFullAttack(this.battle, u, pl, this.fullAttack)));
  }

  /** Run f with the hero standing where the plan attacks from (after its approach), then put the hero back. */
  private fromSquare<T>(u: Unit, pl: Extract<Plan, { kind: 'attack' }>, f: () => T): T {
    const home = u.pos;
    if (pl.approach) u.pos = pl.approach.to;
    try {
      return f();
    } finally {
      u.pos = home;
    }
  }

  private async run(cmds: Command[], moved = false): Promise<void> {
    const u = this.battle.current();
    for (const c of cmds) {
      if (u.down || u.paralyzedRounds > 0 || this.battle.outcome()) break;
      if (c.t === 'move' && !this.battle.moveOptions(u, this.avoid).has(key(c.to))) break; // the first move stopped short
      if (c.t === 'attack' && !this.battle.canAttack(u, this.battle.unit(c.target), u.attacks[c.weapon])) {
        this.note = `${u.short} stopped short of ${this.battle.unit(c.target).short}.`;
        break;
      }
      try {
        this.battle.exec(c);
      } catch (err) {
        this.note = (err as Error).message;
        break;
      }
    }
    // A walk keeps a picked spell or flask while the standard action is left: move, then cast (D-257).
    const walkOnly = cmds.every((c) => c.t === 'move' || c.t === 'step');
    if (this.mode === 'withdraw' || (this.mode !== 'move' && !(walkOnly && this.battle.canStandard(u)))) this.mode = 'move';
    await this.afterAction(moved);
  }

  private undo(): void {
    if (!this.battle.canUndo()) return;
    this.plan = null;
    this.note = '';
    this.queue = [];
    this.attach(this.battle.undo());
    this.bobbing = null;
    this.syncAll();
    this.refreshOptions();
    const u = this.hero();
    if (u) {
      this.setCursor(u.pos, true);
      this.setBob(u.id);
    }
    this.drawOverlay();
    this.refreshHud();
  }

  /** Draw one map square: a Muse tile with its edge, or the code-drawn texture. */
  private paintTile(p: Pos): void {
    const map = this.battle.map;
    const id = map.terrainId(p);
    const at = (x: number, y: number): string | null => (map.inBounds({ x, y }) ? map.terrainId({ x, y }) : null);
    // Under a standing prop the tile is its ground (grass under a bush), so the prop is not drawn twice.
    const pr = this.props;
    const groundAt = pr ? (x: number, y: number): string | null => { const t = at(x, y); return t && pr.groundOf(t); } : at;
    const gid = pr ? pr.groundOf(id) : id;
    const slot = this.painter.paint(this.tiles.get(key(p)) ?? null, gid, p.x, p.y, groundAt, p.x * TILE + TILE / 2, p.y * TILE + TILE / 2, `t-${gid}`);
    this.tiles.set(key(p), slot);
    pr?.paint(p.x, p.y, id, at);
    // Over a painting, a square whose terrain differs from the painted layout shows its tile on top.
    if (this.paintedAt) {
      const ch = this.paintedAt(p.x, p.y);
      const depth = ch !== null && LEGEND[ch] === id ? 0 : CHANGED_TILE_DEPTH;
      this.ground.setDepthOf(slot.base, depth);
      if (slot.edge) this.ground.setDepthOf(slot.edge, depth);
    }
  }

  /** Put every tile, token and field back in line with the battle (after undo). */
  private syncAll(): void {
    const b = this.battle;
    for (const p of b.map.squares()) this.paintTile(p);
    for (const u of b.units) {
      const t = this.tokens.get(u.id)!;
      this.tweens.killTweensOf(t.c);
      const at = this.proj.center(u.pos);
      t.c.setPosition(at.x, at.y).setAlpha(u.down ? 0 : 1).setScale(1).setDepth(this.proj.depth(u.pos));
      this.tweens.killTweensOf(t.body);
      t.body.y = t.by;
      for (const i of t.imgs) i.clearTint();
      this.drawHp(u);
    }
    this.drawFields();
  }

  private endPlayerTurn(): void {
    const out = this.battle.outcome();
    if (out) {
      if (this.hooks.end) return; // the game takes over after a battle
      // The plain prototype: after a battle the same button starts the next fight, or the same fight with a new seed.
      const fight = nextFight(this.fight, out);
      this.scene.restart({ ...this.restartData(this.L), battle: newBattle(this.battle.seed + 1, fight), fight });
      return;
    }
    this.plan = null;
    this.note = '';
    this.mode = 'move';
    this.battle.exec({ t: 'end' });
    this.emit('battle:turn-ended');
    void this.runUntilPlayer();
  }

  private autoTurn(): void {
    this.plan = null;
    this.mode = 'move';
    takeAiTurn(this.battle);
    void this.runUntilPlayer();
  }

  private refreshOptions(): void {
    const b = this.battle;
    const u = this.hero() ?? (b.outcome() ? null : b.current());
    if (!u || b.outcome()) {
      this.moves = new Map();
      this.doubles = new Map();
      this.steps = [];
      this.withdraws = new Map();
      return;
    }
    if (!this.trail || !samePos(this.trail[0], u.pos)) this.trail = null;
    this.moves = b.moveOptions(u, this.avoid);
    this.doubles = b.doubleMoveOptions(u, this.avoid);
    this.steps = b.stepOptions(u);
    this.withdraws = b.withdrawOptions(u, this.avoid);
  }

  private async afterAction(moved = false): Promise<void> {
    const gen = this.gen;
    this.busy = true;
    this.setBob(null);
    this.setCursor(null);
    this.drawOverlay();
    this.refreshHud();
    await this.play();
    if (gen !== this.gen) return;
    this.busy = false;
    const b = this.battle;
    const u = b.current();
    const spent = !b.canMove(u) && !b.canStep(u) && !b.canStandard(u) && !(u.prone || u.stuck);
    if (!b.outcome() && (u.down || u.paralyzedRounds > 0 || spent)) {
      await this.wait(450);
      if (gen !== this.gen) return;
      b.exec({ t: 'end' });
      await this.runUntilPlayer();
      return;
    }
    if (moved && !b.outcome()) this.frameTurn(u, false);
    this.refreshOptions();
    if (!b.outcome()) {
      this.setCursor(u.pos, true);
      this.setBob(u.id);
    }
    this.drawOverlay();
    this.refreshHud();
  }

  /** Run enemy and paralyzed turns until a Haterade can act. */
  private async runUntilPlayer(): Promise<void> {
    const gen = this.gen;
    this.busy = true;
    this.setBob(null);
    this.setCursor(null);
    this.drawOverlay();
    this.refreshHud();
    await this.play();
    while (!this.battle.outcome()) {
      if (gen !== this.gen) return;
      const u = this.battle.current();
      await this.maybeRoundBanner();
      if (gen !== this.gen) return;
      if (u.side === 'haterades' && u.paralyzedRounds === 0 && !u.down) break;
      this.refreshHud();
      // The camera glides to a foe that acts out of sight (a zoomed phone map), so its move is seen.
      this.showUnit(u);
      await this.wait(300);
      if (gen !== this.gen) return;
      takeAiTurn(this.battle);
      await this.play();
    }
    if (gen !== this.gen) return;
    this.busy = false;
    this.rush = false;
    this.mode = 'move';
    this.fullAttack = true;
    // A hero who cast last turn starts with the spell on the action bar again, while a use is left (D-257).
    const next = this.battle.outcome() ? null : this.battle.current();
    if (next && this.lastAct.get(next.id) === 'spell' && this.currentSpell(next)) this.mode = 'spell';
    this.refreshOptions();
    if (!this.battle.outcome()) {
      const u = this.battle.current();
      this.frameTurn(u);
      this.setCursor(u.pos, true);
      this.setBob(u.id);
    }
    this.drawOverlay();
    this.refreshHud();
  }

  /** A "Round N" band across the map when a new round starts (not at Instant speed). */
  private async maybeRoundBanner(): Promise<void> {
    const b = this.battle;
    if (!roundBanner(b.round, this.bannerRound, this.hooks.speed?.() ?? 'normal')) {
      this.bannerRound = Math.max(this.bannerRound, b.round);
      return;
    }
    this.bannerRound = b.round;
    this.banner(`Round ${b.round}`, b.round === 1 ? 'The battle begins' : '', 'round');
    await this.wait(650);
  }

  /** A band across the map (D-254). The host draws it in HTML, so it is sharp and never takes a tap. */
  private banner(text: string, sub: string, tone: 'round' | 'win' | 'lose'): void {
    if ((this.hooks.speed?.() ?? 'normal') === 'instant') return;
    this.hooks.banner?.({ text, sub, tone, ms: tone === 'round' ? this.ms(1100) : 1500 });
  }

  /** Glide the camera to a unit that is out of view (only when the map is zoomed in). */
  private showUnit(u: Unit): void {
    const cam = this.cameras.main;
    const v = cam.worldView;
    const { x: cx, y: cy } = this.proj.center(u.pos);
    const mw = this.proj.cell.w / 2, mh = this.proj.cell.h / 2;
    if (cx > v.x + mw && cx < v.right - mw && cy > v.y + mh && cy < v.bottom - mh) return;
    const sx = clampAxis(cx - cam.width / 2, cam.zoom, cam.width, this.mapW());
    const sy = clampAxis(cy - cam.height / 2, cam.zoom, cam.height, this.mapH());
    this.tweens.killTweensOf(cam);
    this.tweens.add({ targets: cam, scrollX: sx, scrollY: sy, duration: this.ms(260), ease: 'Sine.easeInOut' });
  }

  /** The hero whose turn it is bobs gently in place; null stops it. */
  private setBob(id: string | null): void {
    if (this.bobbing === id) return;
    if (this.bobbing) {
      const t = this.tokens.get(this.bobbing);
      if (t) {
        this.tweens.killTweensOf(t.body);
        t.body.y = t.by;
      }
    }
    this.bobbing = id;
    const t = id ? this.tokens.get(id) : undefined;
    if (!t || this.reducedMotion()) return;
    this.tweens.add({ targets: t.body, y: { from: t.by, to: t.by - 3 }, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** Turn a pixel figure to face a square (people turn; campaign art and creatures keep their pose). */
  private face(id: string, to: Pos): void {
    const t = this.tokens.get(id);
    const u = this.battle.units.find((x) => x.id === id);
    if (!t?.turn || !u) return;
    const f = facingFor(u.pos, to, t.turn.facing);
    if (f === t.turn.facing) return;
    t.turn.facing = f;
    turnFigure(this, t.turn.img, t.turn.id, f);
  }

  /** Flash a token's figure white for a moment (a hit lands). */
  private flash(t: Token, times = 1): void {
    if (this.reducedMotion()) return;
    const on = (): void => { for (const i of t.imgs) i.setTintFill(0xffffff); };
    const off = (): void => { for (const i of t.imgs) i.clearTint(); };
    for (let n = 0; n < times; n++) {
      this.time.delayedCall(this.ms(n * 130), on);
      this.time.delayedCall(this.ms(n * 130 + 70), off);
    }
  }

  // --------------------------------------------------------------- animation

  private async play(): Promise<void> {
    while (this.queue.length) {
      const e = this.queue.shift()!;
      switch (e.kind) {
        case 'step':
          await this.animStep(e.unit, e.to);
          break;
        case 'attack':
          await this.animAttack(e.result);
          break;
        case 'damage': {
          const t = this.tokens.get(e.unit)!;
          this.floater(t.c.x, t.c.y - 4, `-${e.amount}`, e.cause.startsWith('fire') ? FL.warn : '#c4b5fd', 18);
          this.flash(t);
          const u = this.battle.unit(e.unit);
          this.drawHp(u);
          await this.wait(260);
          if (u.down) await this.animDown(t);
          break;
        }
        case 'status': {
          const t = this.tokens.get(e.unit)!;
          this.floater(t.c.x, t.c.y + 14, e.text, FL.gold, 14);
          this.drawHp(this.battle.unit(e.unit));
          await this.wait(220);
          break;
        }
        case 'terrain':
          // The square and its neighbours: their edges may change (a burnt bridge, an open door).
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            const q = { x: e.at.x + dx, y: e.at.y + dy };
            if (this.battle.map.inBounds(q)) this.paintTile(q);
          }
          break;
        case 'fields':
          this.drawFields();
          break;
        case 'spell': {
          const t = this.tokens.get(e.unit)!;
          this.floater(t.c.x, t.c.y - 24, e.lost ? 'Spell lost' : SPELLS[e.spell].name, e.lost ? FL.bad : FL.gold, 15);
          const g = this.groundTop.add(this.make.graphics({}, false), 5);
          for (const p of e.squares) g.fillStyle(0xfff3b0, 0.6).fillRect(p.x * TILE, p.y * TILE, TILE, TILE);
          this.tweens.add({ targets: g, alpha: 0, duration: 600, onComplete: () => g.destroy() });
          await this.wait(350);
          break;
        }
        case 'turn':
          this.refreshHud();
          break;
        default:
          break;
      }
    }
    for (const u of this.battle.units) this.drawHp(u);
  }

  /** An animation length at the Battle speed setting (D-225). */
  private ms(n: number): number {
    const speed = this.hooks.speed?.() ?? 'normal';
    return animMs(n, this.rush ? rushSpeed(speed) : speed);
  }

  /** A tap, A or Enter while the foes act: play the rest of their turns faster, until the player's next turn. */
  private speedUp(): void {
    if (this.rush || !this.busy || this.hero() || this.battle.outcome()) return;
    if (rushSpeed(this.hooks.speed?.() ?? 'normal') === (this.hooks.speed?.() ?? 'normal')) return;
    this.rush = true;
    this.refreshHud();
  }

  private wait(ms: number): Promise<void> {
    return new Promise((r) => this.time.delayedCall(this.ms(ms), r));
  }

  private tween(cfg: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    const duration = typeof cfg.duration === 'number' ? this.ms(cfg.duration) : cfg.duration;
    return new Promise((r) => this.tweens.add({ ...cfg, duration, onComplete: () => r() }));
  }

  /** One square of a walk: the figure turns that way and glides there with a small hop (D-254). */
  private async animStep(id: string, to: Pos): Promise<void> {
    const t = this.tokens.get(id)!;
    const from = this.proj.gridOf(t.c.x, t.c.y);
    if (t.turn) {
      const f = facingFor(from, to, t.turn.facing);
      if (f !== t.turn.facing) {
        t.turn.facing = f;
        turnFigure(this, t.turn.img, t.turn.id, f);
      }
    }
    t.c.setDepth(Math.max(this.proj.depth(to), this.proj.depth(from)));
    if (!this.reducedMotion()) this.tween({ targets: t.body, y: { from: t.by, to: t.by - 4 }, duration: 55, yoyo: true, ease: 'Sine.easeOut' });
    const end = this.proj.center(to);
    await this.tween({ targets: t.c, x: end.x, y: end.y, duration: 115 });
    t.body.y = t.by;
    t.c.setDepth(this.proj.depth(to));
  }

  /** A downed unit: three white flashes, then it sinks and fades. */
  private async animDown(t: Token): Promise<void> {
    this.flash(t, 2);
    await this.wait(260);
    await this.tween({ targets: t.c, alpha: 0, scale: 0.6, y: t.c.y + 8, duration: 300, ease: 'Quad.easeIn' });
  }

  /**
   * One attack (D-254): the attacker turns to the target, draws back and lunges. A hit flashes the target white and
   * knocks it back a little; a crit shakes the camera; a miss makes the target sidestep. Then the number pops.
   */
  private async animAttack(r: AttackResult): Promise<void> {
    const a = this.tokens.get(r.attacker)!;
    const tu = this.battle.unit(r.target);
    const t = this.tokens.get(r.target)!;
    const au = this.battle.unit(r.attacker);
    this.face(r.attacker, tu.pos);
    this.face(r.target, au.pos);
    const ax = a.c.x, ay = a.c.y;
    const len = Math.max(1, Math.hypot(t.c.x - ax, t.c.y - ay));
    const ux = (t.c.x - ax) / len, uy = (t.c.y - ay) / len;
    const reach = Math.min(len * 0.3, TILE * 0.45);
    if (r.aoo) this.floater(a.c.x, a.c.y - 26, 'Attack of opportunity!', FL.warn, 13);
    const calm = this.reducedMotion();
    if (!calm) await this.tween({ targets: a.c, x: ax - ux * 5, y: ay - uy * 5, duration: 70, ease: 'Quad.easeOut' });
    await this.tween({ targets: a.c, x: ax + ux * reach, y: ay + uy * reach, duration: 80, ease: 'Quad.easeIn' });
    // Only the damage floats over the target (D-253); the roll is in the forecast and the log.
    const pop = damagePopup(r);
    const tx = t.c.x, ty = t.c.y;
    if (r.hit && pop.tone !== 'none') {
      this.flash(t);
      if (!calm) this.tweens.add({ targets: t.c, x: tx + ux * 6, y: ty + uy * 6, duration: this.ms(60), yoyo: true, ease: 'Quad.easeOut', onComplete: () => t.c.setPosition(tx, ty) });
      const shake = shakeFor(r);
      if (shake && !calm) this.cameras.main.shake(this.ms(r.downed ? 240 : 170), shake);
    } else if (!calm) {
      // A miss: the target leans aside, across the line of the swing.
      this.tweens.add({ targets: t.c, x: tx - uy * 8, y: ty + ux * 8, duration: this.ms(90), yoyo: true, ease: 'Sine.easeOut', onComplete: () => t.c.setPosition(tx, ty) });
    }
    this.floater(t.c.x, t.c.y - 4, pop.text, pop.tone === 'crit' ? FL.gold : pop.tone === 'hit' ? FL.bad : '#d8d8d8', pop.tone === 'crit' ? 24 : 20);
    if (r.paralysis?.paralyzed) this.floater(t.c.x, t.c.y + 16, 'Paralyzed!', '#b8a8ff', 15);
    this.drawHp(tu);
    this.refreshHud();
    await this.tween({ targets: a.c, x: ax, y: ay, duration: 130, ease: 'Quad.easeOut' });
    await this.wait(320);
    if (r.downed) await this.animDown(t);
  }

  /** A number or word that pops over the map, bounces into place, then rises and fades (its time is not sped up: D-225). */
  private floater(x: number, y: number, text: string, color: string, size: number): void {
    const f = this.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#000', strokeThickness: 5 })
      .setOrigin(0.5).setDepth(50);
    this.floaters.add(f);
    if (!this.reducedMotion()) {
      f.setScale(0.3);
      this.tweens.add({ targets: f, scale: 1, y: y - 10, duration: 220, ease: 'Back.easeOut' });
    }
    this.tweens.add({ targets: f, y: y - 34, alpha: 0, delay: 650, duration: 700, ease: 'Sine.easeIn', onComplete: () => this.dropFloater(f) });
  }

  private dropFloater(f: Phaser.GameObjects.Text): void {
    this.floaters.delete(f);
    this.tweens.killTweensOf(f);
    f.destroy();
  }

  /** A new preview starts: old roll and damage popups go, so they do not cover it. */
  private clearFloaters(): void {
    for (const f of [...this.floaters]) this.dropFloater(f);
  }

  private toClient(x: number, y: number): { x: number; y: number } {
    const rect = this.game.canvas.getBoundingClientRect();
    return { x: rect.left + (x / this.L.w) * rect.width, y: rect.top + (y / this.L.h) * rect.height };
  }
}

/** Art comes from public/art, or from data URIs when the page is one inlined file. */
const inlineArt = (): Record<string, string> | undefined => (window as unknown as { __ART?: Record<string, string> }).__ART;
const artUrl = (name: string): string => inlineArt()?.[name] ?? `art/${name}`;
/** Art files in this build: the inlined set, or the public/art listing that vite.config.ts writes in at build time. */
const artFiles = (): Set<string> => new Set(inlineArt() ? Object.keys(inlineArt()!) : assets().art);

/** Fallback hero colours when the party look is not passed in. */
const HERO_COLORS = [0x3d8bfd, 0x8e44ad, 0x16a085, 0xd4a017, 0x2e86c1, 0xe84393]; // no reds: foes are red



const sgn = (n: number) => (n >= 0 ? `+${n}` : `${n}`);
