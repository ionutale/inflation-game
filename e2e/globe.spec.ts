import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('tap a country, then tap the ocean', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	const brazil = await page.evaluate(() => window.__print!.projectCountry('Brazil'));
	await page.touchscreen.tap(brazil.x, brazil.y);
	await expect(page.getByTestId('country-name')).toHaveText('Brazil');
	await page.touchscreen.tap(8, 8);
	await expect(page.getByTestId('country-stub')).toHaveCount(0);
});

test('pinch zoom keeps countries tappable', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.zoomTo(3));
	const argentina = await page.evaluate(() => window.__print!.projectCountry('Algeria'));
	await page.touchscreen.tap(argentina.x, argentina.y);
	await expect(page.getByTestId('country-name')).toHaveText('Algeria');
});

test('no console errors and no accessibility violations', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});
	page.on('pageerror', (error) => errors.push(String(error)));

	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await expect(page.getByTestId('globe-canvas')).toBeVisible();

	const results = await new AxeBuilder({ page }).analyze();
	expect(results.violations).toEqual([]);
	expect(errors).toEqual([]);
});
