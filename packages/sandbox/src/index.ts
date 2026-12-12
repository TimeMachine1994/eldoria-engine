/**
 * The GM script sandbox. One QuickJS runtime per call: a memory cap, a stack cap, a deadline and an instruction
 * budget (the interrupt handler counts its calls). Nothing from the host is exposed; the result is JSON that is
 * checked against the campaign schema, so a script can never do more than an effect could.
 *
 * Runs synchronously once loaded, because story effects apply synchronously; the limits keep any one call under
 * about 100 ms, well under the 400 ms Doherty threshold.
 */
import { getQuickJS, shouldInterruptAfterDeadline, type QuickJSWASMModule } from 'quickjs-emscripten';
import { z } from 'zod';
import { Effect } from '@eldoria/schema';
import type { Effect as EffectT, Value } from '@eldoria/engine/story/types';
import { PRELUDE } from './api';

export { ELDORIA_DTS } from './api';

export interface Limits {
	/** Wall-clock budget per call, ms. */
	ms: number;
	memoryBytes: number;
	stackBytes: number;
	/** Interrupt-handler calls allowed (QuickJS calls it about every 10k bytecode ops). */
	steps: number;
	/** Largest result JSON, characters. */
	outputChars: number;
}

export const DEFAULT_LIMITS: Limits = { ms: 100, memoryBytes: 8 * 1024 * 1024, stackBytes: 256 * 1024, steps: 2000, outputChars: 64 * 1024 };

export interface ScriptInput {
	flags: Record<string, Value>;
	quests: Record<string, string>;
	party?: Array<{ id: string; name: string; cls: string; race: string; level: number; hp: number }>;
	args?: Record<string, Value>;
	seed: number;
}

export type RunResult =
	| { ok: true; value: unknown; effects: EffectT[]; logs: string[] }
	| { ok: false; error: string; logs: string[] };

const Output = z.object({ value: z.unknown(), effects: z.array(Effect).max(50), logs: z.array(z.string()).max(50) });

export class Sandbox {
	constructor(
		private readonly qjs: QuickJSWASMModule,
		readonly limits: Limits = DEFAULT_LIMITS
	) {}

	/** Run `source` (which defines `function run(ctx)`) once with this input. */
	run(source: string, input: ScriptInput, limits: Partial<Limits> = {}): RunResult {
		const L = { ...this.limits, ...limits };
		if (source.length > 20_000) return { ok: false, error: 'The script is longer than 20,000 characters.', logs: [] };
		const rt = this.qjs.newRuntime();
		rt.setMemoryLimit(L.memoryBytes);
		rt.setMaxStackSize(L.stackBytes);
		const deadline = shouldInterruptAfterDeadline(Date.now() + L.ms);
		let steps = 0;
		let reason = '';
		rt.setInterruptHandler((r) => {
			if (++steps > L.steps) {
				reason = 'The script ran too long (step budget). Look for an endless loop.';
				return true;
			}
			if (deadline(r)) {
				reason = `The script ran longer than ${L.ms} ms. Look for an endless loop.`;
				return true;
			}
			return false;
		});
		const vm = rt.newContext();
		try {
			const inputHandle = vm.newString(JSON.stringify({ ...input, seed: input.seed >>> 0 }));
			vm.setProp(vm.global, '__INPUT__', inputHandle);
			inputHandle.dispose();
			const steps1 = vm.evalCode(PRELUDE, 'prelude.js');
			if (steps1.error) {
				const e = vm.dump(steps1.error);
				steps1.error.dispose();
				return { ok: false, error: `Sandbox setup failed: ${describe(e)}`, logs: [] };
			}
			steps1.value.dispose();
			const res = vm.evalCode(`${source}\n;if (typeof run !== 'function') throw new Error('Define function run(ctx) { ... }.');\n__finish__(run(__ctx__));`, 'script.js');
			if (res.error) {
				const e = vm.dump(res.error);
				res.error.dispose();
				return { ok: false, error: reason || describe(e), logs: [] };
			}
			const text = vm.getString(res.value);
			res.value.dispose();
			if (text.length > L.outputChars) return { ok: false, error: 'The script returned too much data.', logs: [] };
			const parsed = Output.safeParse(JSON.parse(text));
			if (!parsed.success) return { ok: false, error: `The script returned something that is not an effect: ${parsed.error.issues[0]?.message}`, logs: [] };
			return { ok: true, value: parsed.data.value, effects: parsed.data.effects as EffectT[], logs: parsed.data.logs };
		} catch (e) {
			return { ok: false, error: reason || (e as Error).message || 'The script failed.', logs: [] };
		} finally {
			vm.dispose();
			rt.dispose();
		}
	}
}

function describe(e: unknown): string {
	if (e && typeof e === 'object' && 'message' in e) {
		const o = e as { name?: string; message: string };
		if (/out of memory/i.test(o.message)) return 'The script used too much memory.';
		if (/stack overflow/i.test(o.message)) return 'The script recursed too deeply.';
		if (/interrupted/i.test(o.message)) return 'The script ran too long. Look for an endless loop.';
		return `${o.name ?? 'Error'}: ${o.message}`;
	}
	return String(e);
}

let loading: Promise<Sandbox> | null = null;

/** A sandbox with its own limits (tests, the studio's Run button). */
export async function createSandbox(limits: Limits = DEFAULT_LIMITS): Promise<Sandbox> {
	return new Sandbox(await getQuickJS(), limits);
}

/** Load QuickJS once (about 500 KB of WebAssembly) and return the sandbox. */
export function loadSandbox(limits?: Limits): Promise<Sandbox> {
	loading ??= getQuickJS().then((q) => new Sandbox(q, limits));
	return loading;
}
