import { defineConfig, devices } from '@playwright/test';

/** Set CHROMIUM_PATH to use a Chromium binary of your own instead of Playwright's download. */
const executablePath = process.env.CHROMIUM_PATH || undefined;

export default defineConfig({
	testDir: 'e2e',
	testMatch: '**/*.e2e.ts',
	timeout: 60_000,
	webServer: { command: 'pnpm build && pnpm preview --port 4173', port: 4173, reuseExistingServer: !process.env.CI, timeout: 180_000 },
	use: { baseURL: 'http://localhost:4173', launchOptions: { executablePath } },
	projects: [
		{ name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, launchOptions: { executablePath } } },
		{ name: 'phone', use: { ...devices['Pixel 7'], launchOptions: { executablePath } } }
	]
});
