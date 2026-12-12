import { describe, expect, it } from 'vitest';
import { MockLanguageModelV4 } from 'ai/test';
import { TUTORIAL } from '@eldoria/content-tutorial';
import { draft } from './generate';

const reply = (text: string) => ({
	content: [{ type: 'text' as const, text }],
	finishReason: { unified: 'stop' as const, raw: 'stop' },
	usage: { inputTokens: { total: 100, noCache: 100, cacheRead: 0, cacheWrite: 0 }, outputTokens: { total: 50, text: 50, reasoning: 0 } },
	warnings: []
});

describe('AI drafts are checked and repaired before the GM sees them', () => {
	it('sends map problems back and returns the fixed map', async () => {
		const model = new MockLanguageModelV4({
			doGenerate: [
				reply('```json\n{ "id": "bridge", "name": "Bridge", "rows": ["....", "..~"] }\n```'),
				reply('{ "id": "bridge", "name": "Bridge", "rows": ["........", "...BB...", "........", "........", "........", "........"] }')
			]
		});
		const r = await draft(model, 'battleMaps', 'A bridge.', TUTORIAL);
		expect(r.attempts).toBe(2);
		expect(r.notes).toEqual([]);
		expect((r.value as { rows: string[] }).rows).toHaveLength(6);
		const repair = JSON.stringify(model.doGenerateCalls[1].prompt);
		expect(repair).toContain('row 1 has 3 characters');
	});

	it('runs scripts in the sandbox and repairs a forbidden call', async () => {
		const model = new MockLanguageModelV4({
			doGenerate: [
				reply(JSON.stringify({ source: 'function run(ctx) { if (Math.random() > 0.5) ctx.add({ gold: 5 }); }', hooks: ['effect'], description: 'Tip' })),
				reply(JSON.stringify({ source: 'function run(ctx) { if (ctx.dice("1d20") > 10) ctx.add({ gold: 5 }); }', hooks: ['effect'], description: 'Tip' }))
			]
		});
		const r = await draft(model, 'script', 'Sometimes give 5 gold.', TUTORIAL);
		expect(r.attempts).toBe(2);
		expect(r.notes).toEqual([]);
		expect(JSON.stringify(model.doGenerateCalls[1].prompt)).toContain('ctx.dice');
	});

	it('gives up after three tries and says what is still wrong', async () => {
		const model = new MockLanguageModelV4({ doGenerate: [reply('no json here'), reply('still none'), reply('{"id": 1}')] });
		const r = await draft(model, 'quests', 'A quest.', TUTORIAL);
		expect(r.attempts).toBe(3);
		expect(r.notes.length).toBeGreaterThan(0);
	});

	it('tells the model which flags and ids exist', async () => {
		const model = new MockLanguageModelV4({ doGenerate: [reply('{"id":"q","title":"Q","source":"","summary":"S"}')] });
		await draft(model, 'quests', 'A quest.', TUTORIAL);
		const system = JSON.stringify(model.doGenerateCalls[0].prompt);
		expect(system).toContain('drill_1_done');
		expect(system).toContain('Never invent flags'.toLowerCase().slice(0, 5));
	});
});
