import { expect, test } from '@playwright/test';

test('a GM forks the drill yard, paints a map, writes a script, and playtests the draft', async ({ page }) => {
	test.skip(test.info().project.name === 'phone', 'The studio is for tablets and computers.');
	test.setTimeout(120_000);
	await page.goto('/signup', { waitUntil: 'networkidle' });
	await page.getByLabel('Name').fill('GM');
	await page.getByLabel('Email').fill(`gm${Date.now()}@example.com`);
	await page.getByLabel('Password').fill('supersecret1');
	await page.getByRole('button', { name: 'Create account' }).click();
	await page.waitForURL('**/home');

	await page.goto('/studio', { waitUntil: 'networkidle' });
	await page.getByLabel('Name').fill('My Drill Yard');
	await page.getByText('The drill yard').click();
	await page.getByRole('button', { name: 'Create' }).click();
	await page.waitForURL(/studio\/[0-9a-f-]+$/, { waitUntil: 'networkidle' });
	await expect(page.getByText('No problems')).toBeVisible();
	const base = page.url();

	await page.goto(`${base}/battleMaps/drill_open`, { waitUntil: 'networkidle' });
	await page.getByRole('radio', { name: /Deep water/ }).click();
	await page.locator('.cell').nth(3).dispatchEvent('pointerdown');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await expect(page.getByText('Saved.')).toBeVisible();

	await page.goto(`${base}/scripts/new?newId=lucky`, { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Run' }).click();
	await expect(page.locator('pre.out')).toContainText('OK in');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await page.waitForURL('**/scripts/lucky');

	await page.goto(base, { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Playtest' }).click();
	await page.waitForURL('**/play/**');
	await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible({ timeout: 20_000 });

	// Publish it publicly; it shows in the gallery, and its page starts a run of the published version.
	await page.goto(base, { waitUntil: 'networkidle' });
	await page.getByLabel('What changed').fill('First release');
	await page.getByText('Public', { exact: true }).click();
	await page.getByRole('button', { name: 'Publish a new version' }).click();
	await expect(page.getByText('Published version 1.')).toBeVisible();
	await page.goto('/campaigns?q=My%20Drill%20Yard', { waitUntil: 'networkidle' });
	await page.getByRole('link', { name: /My Drill Yard/ }).first().click();
	await page.getByRole('link', { name: 'Play' }).click();
	await page.waitForURL('**/runs/new**', { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: 'Set out' }).click();
	await page.waitForURL('**/play/**');
	await expect(page.getByRole('button', { name: 'Menu' })).toBeVisible({ timeout: 20_000 });
});
