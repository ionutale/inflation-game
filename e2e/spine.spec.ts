import { expect, test } from '@playwright/test';

async function ready(page: import('@playwright/test').Page) {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
}

test('capture makes the true number real', async ({ page }) => {
	await ready(page);
	await page.evaluate(() => window.__print!.select('Argentina'));
	await expect(page.getByTestId('dossier-true')).toHaveText('not measured');

	// The button, not the hook: this is the verb the player actually has.
	await page.getByTestId('capture-statistics').click();
	await page.evaluate(() => window.__print!.advanceSeconds(2));

	await expect(page.getByTestId('dossier-true')).not.toHaveText('not measured');
	const published = await page.getByTestId('dossier-perceived').textContent();
	const actual = await page.getByTestId('dossier-true').textContent();
	expect(actual).not.toBe(published);
});

test('insight buys nodes and the node shows as owned', async ({ page }) => {
	await ready(page);
	await page.evaluate(() => window.__print!.select('Argentina'));
	// The button, not the hook: this is the verb the player actually has.
	await page.getByTestId('capture-statistics').click();
	await page.evaluate(() => window.__print!.advanceSeconds(2));
	const before = await page.evaluate(() => window.__print!.insight());
	expect(before).toBeGreaterThan(0);

	await page.evaluate(() => window.__print!.evolve('deficit-spending'));
	await page.evaluate(() => window.__print!.advanceSeconds(1));
	await page.getByTestId('open-evolution').click();
	await expect(page.getByTestId('node-deficit-spending-cost')).toHaveText('✓');
});

test('the evolution button is reachable while a country is open', async ({ page }) => {
	await ready(page);
	await page.evaluate(() => window.__print!.select('Argentina'));
	await expect(page.getByTestId('dossier')).toBeVisible();
	await page.getByTestId('open-evolution').click();
	await expect(page.getByTestId('evolution')).toBeVisible();
});

test('an ending takes over the screen', async ({ page }) => {
	await ready(page);
	await page.evaluate(() => window.__print!.forceEnding('lose'));
	await expect(page.getByTestId('ending-title')).toHaveText('The New Money');
	await page.getByTestId('ending-restart').click();
	await expect(page.getByTestId('ending')).toHaveCount(0);
});
