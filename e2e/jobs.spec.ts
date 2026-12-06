import { expect, test } from '@playwright/test';

const advanceDays = async (page: import('@playwright/test').Page, days: number) => {
	await page.evaluate((total) => {
		window.__print!.setSpeed(4);
		for (let i = 0; i < total / 4; i++) window.__print!.advanceSeconds(1);
	}, days);
};

test('a crisis country shows a jobs problem that survives the clock', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(String(error)));

	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.select('Argentina'));

	await expect(page.getByTestId('dossier-jobs')).toBeVisible();
	const unemployment = (await page.getByTestId('dossier-unemployment').textContent()) ?? '';
	expect(Number(unemployment.match(/(\d+)%/)?.[1] ?? 0)).toBeGreaterThan(5);
	await expect(page.getByTestId('dossier-output')).toContainText('potential');

	await advanceDays(page, 120);
	await expect(page.getByTestId('dossier-unemployment')).toContainText('%');
	await expect(page.getByTestId('dossier-output')).toContainText('potential');
	// The jobs problem must still be a problem after four months.
	const after = (await page.getByTestId('dossier-unemployment').textContent()) ?? '';
	expect(Number(after.match(/(\d+)%/)?.[1] ?? 0)).toBeGreaterThan(4);
	expect(errors).toEqual([]);
});

test('a calm country starts near full employment', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.select('Switzerland'));

	const unemployment = (await page.getByTestId('dossier-unemployment').textContent()) ?? '';
	expect(Number(unemployment.match(/(\d+)%/)?.[1] ?? 99)).toBeLessThan(8);
	await expect(page.getByTestId('dossier-output')).toContainText('potential');
});
