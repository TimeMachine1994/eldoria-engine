import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-vercel';
import { sveltekit } from '@sveltejs/kit/vite';

/**
 * The built-in Eldoria art pack in static/packs/eldoria (the Muse sprites, tile atlas and painted maps from
 * FE-ELDORIA). The renderer is told at run time which files exist (packages/renderer/src/assets.ts).
 */
function eldoriaPack() {
	const dir = new URL('./static/packs/eldoria/', import.meta.url);
	const list = (sub: string, re: RegExp) => {
		const d = new URL(`${sub}/`, dir);
		return existsSync(d) ? readdirSync(d).filter((f) => re.test(f)).sort() : [];
	};
	const mapsIndex = new URL('maps/maps.json', dir);
	return {
		art: [],
		sprites: list('sprites', /\.(png|json)$/),
		tiles: list('tiles', /\.(png|json)$/),
		props: list('props', /\.(png|json)$/),
		painted: existsSync(mapsIndex) ? JSON.parse(readFileSync(mapsIndex, 'utf8')) : {}
	};
}

export default defineConfig({
	define: { __ELDORIA_PACK__: JSON.stringify(eldoriaPack()) },
	optimizeDeps: { include: ['phaser', 'yaml', 'zod'] },
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) => (filename.split(/[/\\]/).includes('node_modules') ? undefined : true)
			},
			adapter: adapter()
		})
	],
	test: {
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
