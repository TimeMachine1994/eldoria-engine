import { error, json } from '@sveltejs/kit';
import { and, count, eq, gte } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { aiRequest } from '#lib/server/db/schema.ts';
import { keyFor, PROVIDERS, type Provider } from '#lib/server/ai/keys.ts';
import { AI_KINDS, draft, modelFor, type AiKind } from '#lib/server/ai/generate.ts';
import { assemble, check, ownedCampaign } from '#lib/server/studio.ts';
import type { RequestHandler } from './$types';

const LIMIT = 30;
const WINDOW_MS = 10 * 60 * 1000;

/**
 * Draft one entity with the GM's own AI key. Body: { campaignId, provider, model, prompt, current? }.
 * Logs metadata only (kind, provider, model, tokens, status): never prompts or keys.
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.user) error(401, 'Sign in first.');
	if (!(AI_KINDS as string[]).includes(params.kind)) error(404, 'The assistant cannot write that yet.');
	const body = (await request.json()) as { campaignId: string; provider: Provider; model?: string; prompt: string; current?: unknown };
	const provider = PROVIDERS.find((p) => p.id === body.provider);
	if (!provider) error(400, 'Pick a provider.');
	if (!body.prompt?.trim() || body.prompt.length > 4000) error(400, 'Describe what you want in up to 4,000 characters.');
	const c = await ownedCampaign(locals.user.id, body.campaignId);
	const since = new Date(Date.now() - WINDOW_MS);
	const [{ n }] = await db.select({ n: count() }).from(aiRequest).where(and(eq(aiRequest.userId, locals.user.id), gte(aiRequest.createdAt, since)));
	if (n >= LIMIT) error(429, `That is ${LIMIT} drafts in 10 minutes. Wait a few minutes and try again.`);
	const apiKey = await keyFor(locals.user.id, provider.id);
	if (!apiKey) error(400, `Add your ${provider.name} key in Settings first.`);
	const doc = check(await assemble(c.id)).campaign;
	if (!doc) error(400, 'Fix the campaign’s format problems first; the assistant needs to read it.');
	const modelId = (body.model || provider.defaultModel).slice(0, 80);
	const log = (status: string, usage?: { inputTokens?: number; outputTokens?: number }) =>
		db.insert(aiRequest).values({ userId: locals.user!.id, campaignId: c.id, kind: params.kind, provider: provider.id, model: modelId, status, inputTokens: usage?.inputTokens, outputTokens: usage?.outputTokens });
	try {
		const result = await draft(modelFor(provider.id, apiKey, modelId), params.kind as AiKind, body.prompt, doc, body.current);
		await log(result.notes.length ? 'unresolved' : 'ok', result.usage);
		return json({ value: result.value, notes: result.notes, attempts: result.attempts });
	} catch (e) {
		await log('error');
		const msg = (e as Error).message ?? '';
		error(502, /401|invalid.*key|authentication/i.test(msg) ? 'The provider refused the key. Check it in Settings.' : `The provider failed: ${msg.slice(0, 200)}`);
	}
};
