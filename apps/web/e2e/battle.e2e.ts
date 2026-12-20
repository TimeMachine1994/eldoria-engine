import { expect, test, type Page } from '@playwright/test';

type Proto = {
	isIdle(): boolean;
	tileToClient(x: number, y: number): { x: number; y: number };
	battle: { current(): { side: string; pos: { x: number; y: number } }; units: Array<{ id: string; side: string; down: boolean; pos: { x: number; y: number } }> };
};

const idle = (page: Page) => page.waitForFunction(() => (window as unknown as { __proto?: Proto }).__proto?.isIdle());

test('the plain battle shows the HUD and plays a move with Confirm', async ({ page }) => {
	await page.goto('/dev/battle?seed=20261211');
	await expect(page.getByRole('region', { name: 'Battle' })).toBeVisible();
	await expect(page.locator('.banner')).toContainText('Round 1');
	await idle(page);
	// Tap a square two to the right of the hero: a move preview, then Confirm moves the hero.
	const target = await page.evaluate(() => {
		const p = (window as unknown as { __proto: Proto }).__proto;
		const me = p.battle.current().pos;
		return p.tileToClient(me.x + 1, me.y + 1);
	});
	if (test.info().project.name === 'phone') await page.touchscreen.tap(target.x, target.y);
	else await page.mouse.click(target.x, target.y);
	const confirm = page.getByRole('button', { name: /^Confirm/ });
	await expect(confirm).toBeEnabled();
	await confirm.click();
	await idle(page);
	await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled();
	await page.getByRole('button', { name: 'Undo' }).click();
	await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

test('End turn hands over and the foes act', async ({ page }) => {
	await page.goto('/dev/battle?seed=7');
	await idle(page);
	const before = await page.locator('.banner').textContent();
	await page.getByRole('button', { name: 'End turn' }).click();
	await expect(page.locator('.banner')).not.toHaveText(before ?? '');
});

test('the isometric board stands props up; the square board has none', async ({ page }) => {
	const props = () => page.evaluate(() => (window as unknown as { __proto: { scene: { props: { size: number } | null } } }).__proto.scene.props?.size ?? null);
	await page.goto('/dev/battle?seed=7');
	await idle(page);
	expect(await props()).toBeGreaterThan(0);
	await page.goto('/dev/battle?seed=7&view=square');
	await idle(page);
	expect(await props()).toBeNull();
});
