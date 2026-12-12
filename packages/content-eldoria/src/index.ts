import { migrateCampaign, type Campaign } from '@eldoria/schema';
import raw from '../campaign.json';

/** The Eldoria campaign, parsed and checked against the current schema. */
export const ELDORIA: Campaign = migrateCampaign(raw);
