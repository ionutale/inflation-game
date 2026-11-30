import { expect, test } from '@playwright/test';

const advanceDays = async (page: import('@playwright/test').Page, days: number) => {
	await page.evaluate((total) => {
		window.__print!.setSpeed(4);
		for (let i = 0; i < total / 4; i++) window.__print!.advanceSeconds(1);
	}, days);
};

test('a floating currency is visible and moves when you print', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(String(error)));

	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.select('Argentina'));

	await expect(page.getByTestId('dossier-currency')).toBeVisible();
	await expect(page.getByTestId('dossier-regime')).toContainText('float');

	await page.getByTestId('push-small').click();
	await advanceDays(page, 80);

	await expect(page.getByTestId('dossier-fx')).not.toContainText('0% since day 1');
	await expect(page.getByTestId('dossier-fx')).toContainText('% since day 1');
	expect(errors).toEqual([]);
});

test('a euro member cannot devalue and has no parallel rate', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.select('Germany'));

	await expect(page.getByTestId('dossier-regime')).toContainText('euro');
	await expect(page.getByTestId('dossier-premium')).toHaveCount(0);
	await advanceDays(page, 80);
	await expect(page.getByTestId('dossier-regime')).toContainText('euro');
	// The euro crawls with the whole currency area; a member cannot crash alone.
	const text = (await page.getByTestId('dossier-fx').textContent()) ?? '';
	const percent = Number(text.match(/(\d+)%/)?.[1] ?? 999);
	expect(percent).toBeLessThan(10);
});

test('a dollarised economy cannot be printed into, and says why', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.select('Ecuador'));

	await expect(page.getByTestId('dossier-regime')).toContainText('dollarized');
	await expect(page.getByTestId('dossier-dollarization')).toContainText('100%');
	await expect(page.getByTestId('push-small')).toBeDisabled();
	await expect(page.getByTestId('dossier-push-hint')).toContainText('no currency of its own');
});
