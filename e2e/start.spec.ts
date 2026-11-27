import { expect, test } from '@playwright/test';

test('the start screen requires an origin and a country', async ({ page }) => {
	await page.goto('/?test=start');
	await expect(page.getByTestId('start')).toBeVisible();
	await expect(page.getByTestId('begin')).toBeDisabled();

	await page.getByTestId('origin-war').click();
	await page.getByTestId('start-Turkey').click();
	await page.getByTestId('begin').click();

	await expect(page.getByTestId('start')).toHaveCount(0);
	await expect(page.getByTestId('hud-day')).toBeVisible();
});

test('a run survives a reload', async ({ page }) => {
	await page.goto('/?test=start');
	await page.getByTestId('start-Argentina').click();
	await page.getByTestId('begin').click();
	await page.evaluate(() => window.__print?.setSpeed(4));
	await page.waitForTimeout(1200);

	await page.reload();
	await page.getByTestId('resume').click();
	await expect(page.getByTestId('start')).toHaveCount(0);
	await expect(page.getByTestId('hud-day')).not.toHaveText('0');
});
