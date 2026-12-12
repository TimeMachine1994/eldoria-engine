/**
 * The on-screen game pad as a pure input bridge. The host draws the pad (a Svelte component) and calls padPress;
 * whichever scene holds the pad gets the presses. FE-ELDORIA's DOM pad lived in src/ui/gbaPad.ts.
 */
import type { Facing } from '@eldoria/engine/rpg/types';

export type PadKind = 'deck' | 'wings' | 'side' | 'desk';

export interface PadField {
  dir(d: Facing | null): void;
  a(): void;
  b(down: boolean): void;
  start(): void;
}

let field: PadField | null = null;
let layoutListener: ((kind: PadKind) => { deck: number; wing: number }) | null = null;

/** The host tells the renderer how much room its pad takes for a layout (css px), so the field can keep clear of it. */
export function onPadLayout(fn: ((kind: PadKind) => { deck: number; wing: number }) | null): void {
  layoutListener = fn;
}

export function setPadLayout(kind: PadKind): { deck: number; wing: number } {
  return layoutListener?.(kind) ?? { deck: 0, wing: 0 };
}

/** The scene that gets presses (null: none, for example during a map change). */
export function setPadField(next: PadField | null): void {
  if (field && field !== next) field.dir(null);
  field = next;
}

/** A scene that takes the pad for a while (a battle over the sleeping field). Returns a function that gives it back. */
export function pushPadField(next: PadField): () => void {
  const before = field;
  setPadField(next);
  return () => {
    if (field === next) setPadField(before);
  };
}

/** Called by the host's pad. */
export const padPress = {
  dir: (d: Facing | null) => field?.dir(d),
  a: () => field?.a(),
  b: (down: boolean) => field?.b(down),
  start: () => field?.start()
};
