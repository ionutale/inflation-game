import { expect, test } from '@playwright/test';

// Feedback that only a real cascade can answer: computed styles, not DOM shape.

test('a refused press shakes instead of flashing success', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.select('Argentina'));

	// The first push is accepted; the second inside the cooldown is refused.
	await page.getByTestId('push-small').click();
	await expect(page.getByTestId('dossier-note')).toContainText('Printed');
	await page.getByTestId('push-small').click();
	await expect(page.getByTestId('dossier-note')).toContainText('Not affordable');

	const animation = await page
		.getByTestId('push-small')
		.evaluate((el) => getComputedStyle(el).animationName);
	expect(animation).toBe('refuse');
});

test('the ending can be left the moment it appears', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.forceEnding('win'));
	await expect(page.getByTestId('ending')).toBeVisible();

	const opacity = await page
		.getByTestId('ending-restart')
		.evaluate((el) => Number(getComputedStyle(el).opacity));
	expect(opacity).toBeGreaterThan(0.9);
});

test('the operating system setting stops even the CSS-only motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));

	const seconds = await page
		.locator('[data-testid="ticker"] .line')
		.evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
	expect(seconds).toBeLessThan(0.01);
});
