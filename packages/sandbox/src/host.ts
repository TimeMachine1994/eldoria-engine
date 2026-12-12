/**
 * Plugs the sandbox into the story engine (engine story/scripts.ts): a campaign's scripts become what
 * `{ script: ... }` effects and conditions run. The seed for each call comes from the run's d20, so replays match.
 */
import type { ScriptCall, ScriptHost } from '@eldoria/engine/story/scripts';
import type { Campaign } from '@eldoria/schema';
import type { Sandbox } from './index';

export interface HostOptions {
	/** Where script logs and errors go (the studio's playtest console; the console in play). */
	onLog?(scriptId: string, line: string, error?: boolean): void;
	party?: () => Array<{ id: string; name: string; cls: string; race: string; level: number; hp: number }>;
}

export function scriptHostFor(sandbox: Sandbox, campaign: Pick<Campaign, 'scripts'>, opts: HostOptions = {}): ScriptHost {
	const byId = new Map(campaign.scripts.map((s) => [s.id, s]));
	/**
	 * Scripts switched off for this session. QuickJS cannot interrupt one huge native allocation (a memory bomb
	 * spends seconds in garbage collection before it fails), so a script that overruns its budget badly runs once
	 * and never again until reload.
	 */
	const disabled = new Set<string>();
	const call = (c: ScriptCall, hook: 'effect' | 'condition') => {
		if (disabled.has(c.id)) return null;
		const s = byId.get(c.id);
		if (!s) {
			opts.onLog?.(c.id, `No script called "${c.id}".`, true);
			return null;
		}
		if (!s.hooks.includes(hook)) {
			opts.onLog?.(c.id, `Script "${c.id}" is not marked for use as ${hook === 'effect' ? 'an effect' : 'a condition'}.`, true);
			return null;
		}
		const seed = (c.d20() * 0x9e3779b1) ^ (Object.keys(c.state.flags).length * 0x85ebca6b);
		const started = Date.now();
		const r = sandbox.run(s.source, { flags: c.state.flags, quests: c.state.quests, args: c.args, party: opts.party?.() ?? [], seed });
		if (Date.now() - started > Math.max(sandbox.limits.ms * 4, 1000)) {
			disabled.add(c.id);
			opts.onLog?.(c.id, `Script "${c.id}" took ${Date.now() - started} ms and is switched off until the game reloads.`, true);
		}
		for (const l of r.logs) opts.onLog?.(c.id, l);
		if (!r.ok) opts.onLog?.(c.id, r.error, true);
		return r.ok ? r : null;
	};
	return {
		effect: (c) => call(c, 'effect')?.effects ?? [],
		condition: (c) => call(c, 'condition')?.value === true
	};
}
