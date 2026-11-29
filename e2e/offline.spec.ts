import { expect, test } from '@playwright/test';

// True offline behaviour was verified against the deployment: the worker takes
// control on the second load and the game opens with the network disabled.
// `vite preview` cannot serve the SPA fallback this worker precaches, so here we
// prove the installable pieces ship.
test('ships a worker, a manifest and a dead debug hook', async ({ page, request }) => {
	const worker = await request.get('/sw.js');
	expect(worker.status()).toBe(200);
	expect(await worker.text()).toContain('inflation-game-v2');

	const manifest = await request.get('/manifest.webmanifest');
	expect(manifest.status()).toBe(200);
	expect(await manifest.text()).toContain('Inflation Game');

	await page.goto('/');
	await expect(page.locator('link[rel=manifest]')).toHaveCount(1);
	expect(await page.evaluate(() => Boolean((window as { __print?: unknown }).__print))).toBe(false);
});
