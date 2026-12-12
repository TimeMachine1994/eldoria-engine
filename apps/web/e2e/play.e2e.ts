import { expect, test } from '@playwright/test';

type Ctl = {
	fieldHooks(): { talk(id: string): void };
	startBattle(id: string): void;
	mode: string;
	saveStatus: { state: string };
};

test('sign up, start a run, talk, open the menu, fight, and the game saves to the account', async ({ page }) => {
	test.skip(test.info().project.name === 'phone', 'The full flow runs once, on desktop.');
	await page.goto('/signup', { waitUntil: 'networkidle' });
	await page.getByLabel('Name').fill('Tester');
	await page.getByLabel('Email').fill(`e2e${Date.now()}@example.com`);
	await page.getByLabel('Password').fill('supersecret1');
	await page.getByRole('button', { name: 'Create account' }).click();
	await page.waitForURL('**/home');
	await expect(page.getByRole('heading', { name: /Welcome back, Tester/ })).toBeVisible();

	// A first "Start playing" opens the tutorial; this test plays Eldoria itself.
	await expect(page.getByRole('link', { name: 'Start playing' })).toHaveAttribute('href', /builtin:tutorial/);
	await page.goto('/runs/new', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Set out' }).click();
	await page.waitForURL('**/play/**');
	await page.waitForFunction(() => !!(window as unknown as { __eldoria?: Ctl }).__eldoria);
	await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible();

	await page.evaluate(() => (window as unknown as { __eldoria: Ctl }).__eldoria.fieldHooks().talk('veras'));
	await expect(page.getByRole('dialog', { name: 'Talking with Veras' })).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: 'Talking with Veras' })).toBeHidden();

	await page.getByRole('button', { name: 'Menu' }).click();
	await expect(page.getByRole('tab', { name: 'Party' })).toBeVisible();
	await page.getByRole('tab', { name: 'Journal' }).click();
	await expect(page.getByText('Main story')).toBeVisible();
	await page.keyboard.press('Escape');

	await page.evaluate(() => (window as unknown as { __eldoria: Ctl }).__eldoria.startBattle('gravewatch_ford'));
	await expect(page.getByRole('region', { name: 'Battle' })).toBeVisible();
	await page.waitForFunction(() => (window as unknown as { __eldoria: Ctl }).__eldoria.saveStatus.state === 'saved');

	// A reload continues straight into the held battle, from the cloud save.
	await page.reload();
	await expect(page.getByRole('region', { name: 'Battle' })).toBeVisible();
});

test('a signed-out visitor is sent to sign in', async ({ page }) => {
	await page.goto('/home');
	await expect(page).toHaveURL(/\/login\?next=%2Fhome/);
});
