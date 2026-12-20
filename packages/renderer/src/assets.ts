/**
 * Which art files the host app serves. FE-ELDORIA baked these lists in at build time (Vite `define`); the engine
 * gets them at run time instead, so a campaign can bring its own art. Paths are relative to the Phaser loader's
 * baseURL (the host sets `loader.baseURL` in the game config).
 */
export interface PaintedMap {
  kind: 'battle' | 'field';
  name: string;
  file: string;
  small: string;
  rows: string[];
}

export interface AssetManifest {
  /** Full-art files in art/ (<slug>-sprite.png, <slug>-portrait.png). */
  art: string[];
  /** Sprite sheets and portraits in sprites/ (<id>.png + <id>.json, <id>-portrait.png). */
  sprites: string[];
  /** The tile atlas in tiles/ (tiles.png, tiles.json, terrain.json). */
  tiles: string[];
  /** The optional props atlas in props/ (props.png, props.json) for the isometric board's standing props. */
  props?: string[];
  /** Painted map layers in maps/, keyed by painting id. */
  painted: Record<string, PaintedMap>;
  /** Sprite sheets a campaign brings (uploaded art): figure id → image URL and its Phaser atlas data. */
  sheets?: Record<string, { png: string; atlas: object }>;
}

let manifest: AssetManifest = { art: [], sprites: [], tiles: [], painted: {} };

export function configureAssets(m: Partial<AssetManifest>): void {
  manifest = { ...manifest, ...m };
}

export const assets = (): AssetManifest => manifest;

/** Every sprite sheet id available: the pack's files plus the campaign's own sheets. */
export function sheetIds(): string[] {
  const pack = manifest.sprites.filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  return [...new Set([...pack, ...Object.keys(manifest.sheets ?? {})])];
}

/** A file path relative to the pack, or an absolute URL (uploaded art) as is. */
export const urlFor = (dir: string, file: string): string => (/^(https?:|data:|\/)/.test(file) ? file : `${dir}/${file}`);
