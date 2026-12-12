import { invalidate } from '$app/navigation';

export type SaveOutcome = { ok: true; entityId: string; revision: number } | { ok: false; message: string; issues?: string[] };

/** Save one entity of a draft; refresh the studio's problem count afterwards. */
export async function saveEntity(campaignId: string, kind: string, entityId: string, data: unknown, revision: number | null): Promise<SaveOutcome> {
	const res = await fetch(`/api/studio/${campaignId}/entities/${kind}/${encodeURIComponent(entityId)}`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ data, revision })
	});
	const body = await res.json().catch(() => ({ ok: false, message: `Save failed (${res.status}).` }));
	if (res.ok) await invalidate('studio:draft');
	return body;
}

export async function deleteEntity(campaignId: string, kind: string, entityId: string): Promise<boolean> {
	const res = await fetch(`/api/studio/${campaignId}/entities/${kind}/${encodeURIComponent(entityId)}`, { method: 'DELETE' });
	if (res.ok) await invalidate('studio:draft');
	return res.ok;
}

/** A short label for an entity in lists: its title or name, else its id. */
export function labelOf(e: Record<string, unknown>): string {
	return String(e.title ?? e.name ?? e.id ?? '');
}
