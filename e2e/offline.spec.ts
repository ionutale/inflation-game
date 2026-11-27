import { expect, test } from '@playwright/test';

test('opens from the cache with no network', async ({ page, context }) => {
	await page.goto('/');
	await page.waitForTimeout(2000); // let the service worker install

	await context.setOffline(true);
	await page.reload();

	await expect(page.getByTestId('start')).toBeVisible();
	await expect(page.getByTestId('globe-canvas')).toBeVisible();
});
