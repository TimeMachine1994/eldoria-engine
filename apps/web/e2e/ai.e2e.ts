import { expect, test } from '@playwright/test';

test('a GM stores an AI key (write-only) and the studio offers the assistant', async ({ page }) => {
	test.skip(test.info().project.name === 'phone', 'The studio is for tablets and computers.');
	await page.goto('/signup', { waitUntil: 'networkidle' });
	await page.getByLabel('Name').fill('AI GM');
	await page.getByLabel('Email').fill(`ai${Date.now()}@example.com`);
	await page.getByLabel('Password').fill('supersecret1');
	await page.getByRole('button', { name: 'Create account' }).click();
	await page.waitForURL('**/home');

	await page.goto('/settings', { waitUntil: 'networkidle' });
	await page.getByLabel('API key').fill('sk-ant-test-0000000000000000-WXYZ');
	await page.getByRole('button', { name: 'Save key' }).click();
	await expect(page.getByText('Key saved.')).toBeVisible();
	await expect(page.getByText('…WXYZ')).toBeVisible();
	expect(await page.content()).not.toContain('sk-ant-test-0000000000000000');

	await page.goto('/studio', { waitUntil: 'networkidle' });
	await page.getByLabel('Name').fill('AI test');
	await page.getByText('Blank').click();
	await page.getByRole('button', { name: 'Create' }).click();
	await page.waitForURL(/studio\/[0-9a-f-]+$/, { waitUntil: 'networkidle' });
	await page.goto(`${page.url()}/battleMaps/new?newId=bridge`, { waitUntil: 'networkidle' });
	await page.getByRole('button', { name: '✦ Assistant' }).click();
	await expect(page.getByLabel('Provider')).toHaveValue('anthropic');
	await expect(page.getByRole('button', { name: 'Draft it' })).toBeDisabled();
});
