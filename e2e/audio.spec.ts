import { expect, test } from '@playwright/test';

const VOICES = ['ui', 'print', 'confirm', 'refuse', 'alarm', 'phase'] as const;

test('every voice is audible, the press is loudest, and nothing clips', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));

	const peaks: Record<string, number> = {};
	for (const voice of VOICES) {
		peaks[voice] = await page.evaluate((name) => window.__print!.audioPeak(name), voice);
		expect(peaks[voice], `${voice} peak`).toBeGreaterThan(0.02);
		expect(peaks[voice], `${voice} peak`).toBeLessThan(0.9);
	}

	expect(peaks.print).toBeGreaterThan(peaks.ui * 3);
});

test('the refusal survives a phone speaker', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));

	const refuse = await page.evaluate(() => window.__print!.audioBandPeak('refuse'));
	const bed = await page.evaluate(() => window.__print!.audioBedBandPeak());
	expect(refuse).toBeGreaterThan(0.03);
	expect(refuse).toBeGreaterThan(bed * 3);
});

test('the room is audible behind a hit', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));

	const tail = await page.evaluate(() => window.__print!.audioTail('confirm'));
	expect(tail).toBeGreaterThan(0.001);
});

test('the bed sits under the taps', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));

	const bed = await page.evaluate(() => window.__print!.audioBedBandPeak());
	const ui = await page.evaluate(() => window.__print!.audioBandPeak('ui'));
	expect(bed).toBeGreaterThan(0.002);
	expect(bed).toBeLessThan(ui);
});

test('a real tap reaches the engine, and fast taps stay sane', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(String(error)));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});

	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.select('Argentina'));
	await page.evaluate(() => window.__print!.audioResetPlays());

	for (let i = 0; i < 10; i++) await page.getByTestId('push-small').click();

	const plays = await page.evaluate(() => window.__print!.audioPlays());
	expect(plays).toBeGreaterThan(0);
	expect(plays).toBeLessThanOrEqual(10);
	expect(errors).toEqual([]);
});

test('sound off is actually silent', async ({ page }) => {
	await page.addInitScript(() => {
		localStorage.setItem(
			'inflation-game.settings.v1',
			JSON.stringify({ sound: false, music: true, volume: 0.6, haptics: true, motion: true })
		);
	});
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.select('Argentina'));
	await page.evaluate(() => window.__print!.audioResetPlays());
	await page.getByTestId('push-small').click();

	expect(await page.evaluate(() => window.__print!.audioPlays())).toBe(0);
});

test('audio unlocks on the first tap even with music off', async ({ page }) => {
	await page.addInitScript(() => {
		localStorage.setItem(
			'inflation-game.settings.v1',
			JSON.stringify({ sound: true, music: false, volume: 0.6, haptics: true, motion: true })
		);
		const Original = window.AudioContext;
		(window as unknown as { __contexts: AudioContext[] }).__contexts = [];
		window.AudioContext = class extends Original {
			constructor(...args: ConstructorParameters<typeof AudioContext>) {
				super(...args);
				(window as unknown as { __contexts: AudioContext[] }).__contexts.push(this);
			}
		};
	});
	await page.goto('/?test=start');
	await page.getByTestId('start-Argentina').click();
	await page.getByTestId('begin').click();

	const state = await page.evaluate(() => {
		const contexts = (window as unknown as { __contexts: AudioContext[] }).__contexts;
		return { count: contexts.length, state: contexts[0]?.state };
	});
	expect(state.count).toBe(1);
	expect(state.state).toBe('running');
});
