import { describe, expect, it } from 'vitest';
import { advance } from './advance';
import { COUNTRIES } from './content/countries';
import { statsFor } from './content/stats';
import { createWorld } from './world';

const noLinks = {};

const world = (seed = 1) =>
	createWorld({
		seed,
		countries: COUNTRIES,
		links: {} as never,
		stats: (name) => statsFor(name, 1, seed)
	});

describe('advance', () => {
	it('is pure and deterministic', () => {
		const a = advance(world(3), 50, [], noLinks);
		const b = advance(world(3), 50, [], noLinks);
		expect(JSON.stringify(a)).toBe(JSON.stringify(b));
		expect(world(3).day).toBe(0);
	});

	it('moves the euro for every member at once', () => {
		const start = world();
		start.countries['Germany'].currencyPressure = 1;
		start.countries['Germany'].trueInflation = 300;
		start.countries['France'].currencyPressure = 1;
		start.countries['France'].trueInflation = 300;
		const after = advance(start, 1, [], noLinks);
		// More than the 4% crawl: the members' inflation reached the euro.
		expect(after.euroFx).toBeGreaterThan(100.1);
		expect(after.countries['Germany'].fx).toBe(after.euroFx);
		expect(after.countries['France'].fx).toBe(after.euroFx);
		expect(after.countries['Argentina'].fx).not.toBe(after.euroFx);
	});

	it('advances the day counter one per tick', () => {
		expect(advance(world(), 7, [], noLinks).day).toBe(7);
	});

	it('applies a command on its day only', () => {
		const pushed = advance(
			world(),
			3,
			[{ day: 2, kind: 'push', country: 'Argentina', amount: 5 }],
			noLinks
		);
		const plain = advance(world(), 3, [], noLinks);
		expect(pushed.countries['Argentina'].trueInflation).toBeGreaterThan(
			plain.countries['Argentina'].trueInflation
		);
	});

	it('counts what the player did, for the run report', () => {
		const after = advance(
			world(),
			3,
			[{ day: 1, kind: 'push', country: 'Argentina', amount: 2 }],
			noLinks
		);
		expect(after.stats.pushes).toBe(1);
	});

	it('does not care what order commands arrive in', () => {
		const a = advance(
			world(),
			20,
			[
				{ day: 2, kind: 'push', country: 'Argentina', amount: 2 },
				{ day: 2, kind: 'push', country: 'Brazil', amount: 3 }
			],
			noLinks
		);
		const b = advance(
			world(),
			20,
			[
				{ day: 2, kind: 'push', country: 'Brazil', amount: 3 },
				{ day: 2, kind: 'push', country: 'Argentina', amount: 2 }
			],
			noLinks
		);
		expect(JSON.stringify(a)).toBe(JSON.stringify(b));
	});
});
