import { beforeAll, describe, expect, it } from 'vitest';
import { createSandbox, DEFAULT_LIMITS, type Sandbox } from '../src';
import { scriptHostFor } from '../src/host';
import { apply, newState, test as testCond } from '@eldoria/engine/story/engine';
import { setScriptHost } from '@eldoria/engine/story/scripts';
import type { Story } from '@eldoria/engine/story/types';

let sb: Sandbox;
beforeAll(async () => {
	// Generous time limits: CI runners are slow and busy. The loop test sets its own tight deadline.
	sb = await createSandbox({ ...DEFAULT_LIMITS, ms: 2000, steps: 1_000_000 });
});
const input = (extra = {}) => ({ flags: { gold: 10, met_veras: false }, quests: { main: 'active' }, seed: 42, ...extra });

describe('sandbox: what scripts can do', () => {
	it('returns effects built with ctx', () => {
		const r = sb.run(`function run(ctx) { ctx.add({ gold: ctx.args.amount }); ctx.set({ met_veras: true }); ctx.log('paid', ctx.args.amount); }`, input({ args: { amount: 5 } }));
		expect(r).toEqual({ ok: true, value: null, effects: [{ add: { gold: 5 } }, { set: { met_veras: true } }], logs: ['paid 5'] });
	});

	it('answers conditions from flags and quests', () => {
		const src = `function run(ctx) { return ctx.flag('gold') >= 10 && ctx.questStatus('main') === 'active'; }`;
		expect(sb.run(src, input())).toMatchObject({ ok: true, value: true });
		expect(sb.run(src, input({ flags: { gold: 3 } }))).toMatchObject({ ok: true, value: false });
	});

	it('rolls seeded dice: the same seed gives the same rolls', () => {
		const src = `function run(ctx) { return [ctx.dice('1d20'), ctx.dice('2d6+1'), ctx.dice('1d4')]; }`;
		const a = sb.run(src, input());
		const b = sb.run(src, input());
		const c = sb.run(src, input({ seed: 43 }));
		expect(a.ok && b.ok).toBe(true);
		expect(a).toEqual(b);
		expect(c).not.toEqual(a);
	});
});

describe('sandbox: what scripts cannot do', () => {
	it('has no Math.random, Date, network, timers or host modules', () => {
		expect(sb.run(`function run() { return Math.random(); }`, input())).toMatchObject({ ok: false, error: expect.stringContaining('ctx.dice') });
		expect(sb.run(`function run() { return typeof Date; }`, input())).toMatchObject({ ok: true, value: 'undefined' });
		expect(sb.run(`function run() { return [typeof fetch, typeof require, typeof process, typeof setTimeout, typeof XMLHttpRequest].join(); }`, input())).toMatchObject({
			ok: true,
			value: 'undefined,undefined,undefined,undefined,undefined'
		});
	});

	it('cannot change what it was given', () => {
		const r = sb.run(`"use strict"; function run(ctx) { ctx.flags.gold = 999; }`, input());
		expect(r.ok).toBe(false);
	});

	it('stops an endless loop quickly', () => {
		const t = Date.now();
		const r = sb.run(`function run() { for (;;) {} }`, input(), { ms: 100, steps: DEFAULT_LIMITS.steps });
		expect(r).toMatchObject({ ok: false, error: expect.stringMatching(/ran (too long|longer)/) });
		expect(Date.now() - t).toBeLessThan(5000);
	});

	it('stops a memory bomb and deep recursion', { timeout: 120_000 }, () => {
		expect(sb.run(`function run() { const a = []; for (let i = 0; ; i++) a.push('x'.repeat(1 << 20) + i); }`, input(), { ms: 2000, steps: 1e9 })).toMatchObject({
			ok: false,
			error: expect.stringContaining('memory')
		});
		expect(sb.run(`function run() { const f = () => f(); f(); }`, input())).toMatchObject({ ok: false, error: expect.stringMatching(/recursed|stack|too long/i) });
	});

	it('only lets valid effects out', () => {
		expect(sb.run(`function run(ctx) { ctx.setQuest('main', 'won'); }`, input())).toMatchObject({ ok: false, error: expect.stringContaining('not an effect') });
		expect(sb.run(`function run(ctx) { for (let i = 0; i < 60; i++) ctx.set({ x: i }); }`, input())).toMatchObject({ ok: false, error: expect.stringContaining('at most 50') });
	});

	it('needs a run function and refuses huge scripts', () => {
		expect(sb.run(`const x = 1;`, input())).toMatchObject({ ok: false, error: expect.stringContaining('function run') });
		expect(sb.run('//'.padEnd(20_001, 'x'), input())).toMatchObject({ ok: false, error: expect.stringContaining('20,000') });
	});

	it('keeps runs apart: globals from one run are gone in the next', () => {
		sb.run(`globalThis.leak = 1; function run() {}`, input());
		expect(sb.run(`function run() { return typeof leak; }`, input())).toMatchObject({ ok: true, value: 'undefined' });
	});
});

describe('story engine with scripts', () => {
	const story: Story = {
		flags: { gold: { type: 'int', default: 0, about: '' }, lucky: { type: 'bool', default: false, about: '' } },
		choices: [],
		quests: [],
		cutscenes: [],
		maps: []
	};
	const scripts = [
		{ id: 'tip', name: 'Tip', source: 'function run(ctx) { ctx.add({ gold: ctx.dice("1d6") }); }', hooks: ['effect' as const], description: '' },
		{ id: 'rich', name: 'Rich', source: 'function run(ctx) { return ctx.flag("gold") >= 3; }', hooks: ['condition' as const], description: '' },
		{ id: 'loop', name: 'Loop', source: 'function run(ctx) { ctx.call("loop"); ctx.add({ gold: 1 }); }', hooks: ['effect' as const], description: '' }
	];

	it('applies script effects, tests script conditions, and stops runaway chains', () => {
		const logs: string[] = [];
		setScriptHost(scriptHostFor(sb, { scripts }, { onLog: (id, l) => logs.push(`${id}: ${l}`) }));
		try {
			const st = newState(story);
			let rolls = 0;
			apply(story, st, [{ script: { id: 'tip' } }], () => (++rolls, 7));
			expect(st.flags.gold).toBeGreaterThanOrEqual(1);
			expect(rolls).toBe(1);
			st.flags.gold = 5;
			expect(testCond({ script: 'rich' }, st)).toBe(true);
			st.flags.gold = 0;
			apply(story, st, [{ script: { id: 'loop' } }], () => 7);
			expect(st.flags.gold).toBe(4);
			apply(story, st, [{ script: { id: 'rich' } }], () => 7);
			expect(logs.some((l) => l.includes('not marked for use as an effect'))).toBe(true);
		} finally {
			setScriptHost(null);
		}
	});
});
