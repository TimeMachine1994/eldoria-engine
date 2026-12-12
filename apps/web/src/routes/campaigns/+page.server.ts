import { gallery } from '#lib/server/gallery.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => ({ q: url.searchParams.get('q') ?? '', items: await gallery(url.searchParams.get('q') ?? '') });
