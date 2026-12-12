/**
 * The `ctx` object a GM script gets, written as plain JavaScript that runs inside QuickJS. It has no access to the
 * host: inputs arrive as a JSON string, results leave as a JSON string. Dice come from a PRNG seeded by the game,
 * so a script rolls the same numbers when a save is replayed. Math.random and Date are removed.
 */
export const PRELUDE = String.raw`
"use strict";
(function () {
  const input = JSON.parse(globalThis.__INPUT__);
  delete globalThis.__INPUT__;
  let seed = input.seed >>> 0;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  Math.random = function () { throw new Error('Math.random is not available: use ctx.dice("1d20").'); };
  delete globalThis.Date;
  const effects = [];
  const logs = [];
  const push = (e) => { if (effects.length >= 50) throw new Error('A script can return at most 50 effects.'); effects.push(e); };
  const deepFreeze = (o) => { if (o && typeof o === 'object') { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); } return o; };
  const ctx = {
    args: deepFreeze(input.args || {}),
    flags: deepFreeze(input.flags || {}),
    party: deepFreeze(input.party || []),
    flag: (id) => input.flags[id],
    questStatus: (id) => input.quests[id] || 'hidden',
    dice: (expr) => {
      const m = /^\s*(\d+)d(\d+)\s*([+-]\s*\d+)?\s*$/.exec(String(expr));
      if (!m) throw new Error('Dice look like 1d20, 2d6+1 or 1d8-1, not "' + expr + '".');
      const n = Math.min(100, Number(m[1])), sides = Math.max(1, Number(m[2]));
      let total = m[3] ? Number(m[3].replace(/\s/g, '')) : 0;
      for (let i = 0; i < n; i++) total += 1 + Math.floor(rand() * sides);
      return total;
    },
    log: (...parts) => { if (logs.length < 50) logs.push(parts.map(String).join(' ').slice(0, 300)); },
    set: (flags) => push({ set: Object.assign({}, flags) }),
    add: (flags) => push({ add: Object.assign({}, flags) }),
    setQuest: (id, status) => push({ quest: { [id]: status } }),
    cutscene: (id) => push({ cutscene: String(id) }),
    battle: (id) => push({ battle: String(id) }),
    offer: (id) => push({ offer: String(id) }),
    mapAction: (id) => push({ map: String(id) }),
    call: (id, args) => push({ script: { id: String(id), args: Object.assign({}, args || {}) } }),
  };
  globalThis.__finish__ = function (value) {
    return JSON.stringify({ value: value === undefined ? null : value, effects, logs });
  };
  globalThis.__ctx__ = Object.freeze(ctx);
})();
`;

/** TypeScript declarations of the script API, for the studio editor and the AI prompt. */
export const ELDORIA_DTS = `/** The context every Eldoria script gets. Define \`function run(ctx) { ... }\`. */
interface EldoriaContext {
  /** Arguments from the effect or condition that called the script. */
  readonly args: Readonly<Record<string, boolean | number | string>>;
  /** Every story flag, read-only. */
  readonly flags: Readonly<Record<string, boolean | number | string>>;
  /** The party: name, class, race, level, hit points. */
  readonly party: ReadonlyArray<{ id: string; name: string; cls: string; race: string; level: number; hp: number }>;
  flag(id: string): boolean | number | string | undefined;
  questStatus(id: string): 'hidden' | 'available' | 'active' | 'done' | 'failed';
  /** Seeded dice: "1d20", "2d6+1". The same save rolls the same numbers. */
  dice(expr: string): number;
  log(...parts: unknown[]): void;
  /** Effects (an effect script's result). At most 50 per run. */
  set(flags: Record<string, boolean | number | string>): void;
  add(flags: Record<string, number>): void;
  setQuest(id: string, status: 'hidden' | 'available' | 'active' | 'done' | 'failed'): void;
  cutscene(id: string): void;
  battle(id: string): void;
  offer(choiceId: string): void;
  mapAction(id: string): void;
  call(scriptId: string, args?: Record<string, boolean | number | string>): void;
}
/** A condition script returns true or false; an effect script calls the effect methods above. */
declare function run(ctx: EldoriaContext): boolean | void;
`;
