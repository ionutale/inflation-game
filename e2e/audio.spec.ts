import { expect, test } from '@playwright/test';

const VOICES = ['ui', 'print', 'confirm', 'refuse', 'alarm', 'phase'] as const;

test('every voice is audible and none clips', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));

	for (const voice of VOICES) {
		const peak = await page.evaluate((name) => window.__print!.audioPeak(name), voice);
		expect(peak, `${voice} peak`).toBeGreaterThan(0.01);
		expect(peak, `${voice} peak`).toBeLessThan(0.99);
	}
});

test('the bed settles in under the effects without clipping', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));

	const peak = await page.evaluate(() => window.__print!.audioBedPeak());
	expect(peak).toBeGreaterThan(0.002);
	expect(peak).toBeLessThan(0.99);
});
