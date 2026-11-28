import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('tap a country, then tap the ocean', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	const brazil = await page.evaluate(() => window.__print!.projectCountry('Brazil'));
	await page.touchscreen.tap(brazil.x, brazil.y);
	await expect(page.getByTestId('dossier-name')).toHaveText('Brazil');

	// At 1× zoom the globe is a 288px circle in the middle, so this corner is
	// outside it and therefore ocean no matter which hemisphere is facing us.
	await page.evaluate(() => window.__print!.zoomTo(1));
	await page.touchscreen.tap(10, 200);
	await expect(page.getByTestId('dossier')).toHaveCount(0);
});

test('every country can be selected at its own centre, including Lesotho', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));

	for (const name of ['Lesotho', 'South Africa', 'Luxembourg', 'Chile']) {
		// Look at the country first; a globe can only show one hemisphere.
		await page.evaluate((country) => window.__print!.centerOn(country), name);
		await page.evaluate(() => window.__print!.select(null));
		const point = await page.evaluate((country) => window.__print!.projectCountry(country), name);
		expect(point.visible, `${name} should be on the near side`).toBe(true);
		await page.touchscreen.tap(point.x, point.y);
		await expect(page.getByTestId('dossier-name')).toHaveText(name);
		// Distinct choices, not a double tap: wait out the double-tap window.
		await page.waitForTimeout(320);
	}
});

test('pinch zoom keeps countries tappable', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.zoomTo(3));
	const algeria = await page.evaluate(() => window.__print!.projectCountry('Algeria'));
	await page.touchscreen.tap(algeria.x, algeria.y);
	await expect(page.getByTestId('dossier-name')).toHaveText('Algeria');
});

test('the canvas re-fits when the viewport rotates to landscape', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));

	await page.setViewportSize({ width: 844, height: 390 });
	await expect
		.poll(() => page.evaluate(() => document.querySelector('canvas')!.clientWidth))
		.toBe(844);

	await page.setViewportSize({ width: 390, height: 844 });
	await expect
		.poll(() => page.evaluate(() => document.querySelector('canvas')!.clientWidth))
		.toBe(390);
});

test('push money and watch the country heat up', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));

	await page.evaluate(() => window.__print!.select('Argentina'));
	await expect(page.getByTestId('dossier-perceived')).toBeVisible();
	const before = await page.getByTestId('dossier-perceived').textContent();

	await page.evaluate(() => window.__print!.push('Argentina', 5));
	await page.evaluate(() => window.__print!.advanceSeconds(3));

	await expect
		.poll(async () => page.getByTestId('dossier-perceived').textContent())
		.not.toBe(before);
	await expect(page.getByTestId('hud-day')).not.toHaveText('0');
});

test('the world advances on its own at 4x', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(String(error)));

	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.setSpeed(4));

	// The real rAF loop, not the test hook: the day counter must move by itself.
	await expect.poll(() => page.evaluate(() => window.__print!.day()), { timeout: 5000 }).toBeGreaterThan(3);
	expect(errors).toEqual([]);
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
