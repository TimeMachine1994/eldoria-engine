/**
 * The bridge from story effects and conditions to GM scripts. The engine stays pure: the host (the web app, or a
 * test) installs a ScriptHost that runs the script in the QuickJS sandbox (packages/sandbox) and returns plain
 * effects or a boolean. With no host installed, script effects do nothing and script conditions are false.
 */
import type { Effect, StoryState, Value } from './types';

export interface ScriptCall {
  id: string;
  args: Record<string, Value>;
  state: StoryState;
  /** The run's seeded d20, so script dice replay the same from a save. */
  d20: () => number;
}

export interface ScriptHost {
  effect(call: ScriptCall): Effect[];
  condition(call: ScriptCall): boolean;
}

let host: ScriptHost | null = null;

export function setScriptHost(h: ScriptHost | null): void {
  host = h;
}

export const scriptHost = (): ScriptHost | null => host;

/** Scripts may call scripts; a chain deeper than this stops (a script that keeps calling itself). */
export const MAX_SCRIPT_DEPTH = 4;
