import { Campaign, SCHEMA_VERSION } from './campaign';

/** MIGRATIONS[n] turns a version n document into version n + 1 (same pattern as the engine's save UPGRADES). */
const MIGRATIONS: Record<number, (doc: Record<string, unknown>) => void> = {};

/** Upgrade any older campaign document to SCHEMA_VERSION and parse it. Throws with plain messages. */
export function migrateCampaign(raw: unknown): Campaign {
	if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('This is not a campaign document.');
	const doc = structuredClone(raw) as Record<string, unknown>;
	let v = typeof doc.schemaVersion === 'number' ? doc.schemaVersion : 0;
	if (v > SCHEMA_VERSION) throw new Error(`This campaign needs a newer version of Eldoria (schema ${v}, this build reads ${SCHEMA_VERSION}).`);
	while (v < SCHEMA_VERSION) {
		const step = MIGRATIONS[v];
		if (!step) throw new Error(`Eldoria cannot upgrade a schema ${v} campaign.`);
		step(doc);
		v += 1;
		doc.schemaVersion = v;
	}
	return Campaign.parse(doc);
}
