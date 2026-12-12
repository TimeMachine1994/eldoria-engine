/**
 * What the battle scene tells the host's HUD after every change (BattleHooks.hud), and the commands the HUD sends
 * back (BattleScene.command). The scene draws only the board; the Svelte HUD draws all of this.
 */
import type { Outcome } from '@eldoria/engine/rules/battle';
import type { TapMode } from '@eldoria/engine/view/tapPlan';

export interface HudButton {
  enabled: boolean;
  label: string;
  /** On (a toggle that is on, or the button the player should press next). */
  active: boolean;
}

export interface HudUnit {
  id: string;
  name: string;
  short: string;
  label: string;
  side: 'haterades' | 'monsters';
  hp: number;
  maxHp: number;
  ac: number;
  speedFt: number;
  /** Conditions as short words: Prone, Burning, Paralyzed 2 rd, DR 3/-. */
  statuses: string[];
  /** Full-art slug (art/<slug>-portrait.png), when the unit has some. */
  art?: string;
  /** Pixel figure / sprite id for the portrait, or null (a shape token). */
  figure: string | null;
  look?: { color: string; shape: string };
}

export interface HudAct {
  icon: string;
  name: string;
  reach: string;
  effect: string;
}

export type HudButtonName = 'view' | 'act' | 'withdraw' | 'full' | 'rise' | 'avoid' | 'undo' | 'confirm' | 'end' | 'auto';

export interface HudState {
  round: number;
  /** "Round 2 · Maren's turn", or the outcome line. */
  banner: string;
  outcome: Outcome;
  /** The foes are acting or an animation plays: commands wait. */
  busy: boolean;
  /** The current unit is the player's. */
  playerTurn: boolean;
  mode: TapMode;
  /** Detailed forecast (Expanded) or headline numbers only (Simple). */
  expanded: boolean;
  avoidAoO: boolean;
  /** The unit the card shows: the target of a planned attack, else whoever's turn it is. */
  shown: HudUnit;
  /** Whose turn it is. */
  current: HudUnit;
  /** What the hero has left this turn. Null on a foe's turn. */
  budget: { standard: boolean; move: boolean; step: boolean } | null;
  /** The forecast panel: what the planned command does, or how to use the current mode. */
  panel: { title: string; warn: string[]; lines: string[] };
  /** Every action the hero can pick (weapons, Power Attack, spells, flask), and the one a tap on a foe uses now. */
  acts: HudAct[];
  actIndex: number;
  /** A planned command waits for Confirm. */
  plan: { kind: string; provokes: boolean } | null;
  buttons: Record<HudButtonName, HudButton>;
  /** The newest log lines (oldest first). */
  log: string[];
}

export type HudCommand =
  | 'view'
  | 'act'
  | 'actPrev'
  | 'withdraw'
  | 'full'
  | 'rise'
  | 'avoid'
  | 'undo'
  | 'confirm'
  | 'end'
  | 'auto'
  | 'cancel'
  | 'zoomIn'
  | 'zoomOut'
  | 'zoomFit';
