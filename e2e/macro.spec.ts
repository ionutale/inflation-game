import { expect, test } from '@playwright/test';

const advanceDays = async (page: import('@playwright/test').Page, days: number) => {
	await page.evaluate((total) => {
		window.__print!.setSpeed(4);
		for (let i = 0; i < total / 4; i++) window.__print!.advanceSeconds(1);
	}, days);
};

test('a crisis country shows a captured bank and a negative real rate', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(String(error)));

	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.select('Argentina'));

	await expect(page.getByTestId('dossier-money')).toBeVisible();
	await expect(page.getByTestId('dossier-expected')).toContainText('%');
	await expect(page.getByTestId('dossier-real')).toContainText('−');
	await expect(page.getByTestId('dossier-captured')).toContainText('captured');

	await advanceDays(page, 120);
	await expect(page.getByTestId('dossier-debt')).toContainText('%');
	await expect(page.getByTestId('dossier-interest')).toContainText('%');
	expect(errors).toEqual([]);
});

test('a credible country has no captured tag and a near-neutral real rate', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.select('Switzerland'));

	await expect(page.getByTestId('dossier-money')).toBeVisible();
	await expect(page.getByTestId('dossier-captured')).toHaveCount(0);
	const text = (await page.getByTestId('dossier-real').textContent()) ?? '';
	const value = Number(text.match(/(\d+)/)?.[1] ?? 999);
	expect(value).toBeLessThan(5);
});
