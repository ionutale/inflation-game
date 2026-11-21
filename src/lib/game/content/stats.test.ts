import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './countries';
import { statsFor } from './stats';

const gdpTotal = () => COUNTRIES.reduce((sum, c) => sum + statsFor(c.name, c.tier, 7).gdpWeight, 0);

describe('country stats', () => {
	it('pins the extremes the game is about', () => {
		expect(statsFor('Argentina', 2, 7).startingInflation).toBeGreaterThan(100);
		expect(statsFor('Turkey', 1, 7).startingInflation).toBeGreaterThan(30);
		expect(statsFor('Switzerland', 1, 7).startingInflation).toBeLessThan(3);
		expect(statsFor('Japan', 1, 7).startingInflation).toBeLessThan(3);
	});

	it('is stable for the same seed and different across countries', () => {
		expect(statsFor('Chile', 2, 3)).toEqual(statsFor('Chile', 2, 3));
		expect(statsFor('Chile', 2, 3)).not.toEqual(statsFor('Peru', 2, 3));
	});

	it('keeps every stat in range and gdp weights summing to one', () => {
		for (const c of COUNTRIES) {
			const s = statsFor(c.name, c.tier, 7);
			expect(s.startingInflation).toBeGreaterThanOrEqual(0);
			expect(s.debtToGdp).toBeGreaterThan(20);
			expect(s.debtToGdp).toBeLessThan(320);
			expect(s.reserves).toBeGreaterThan(0);
			for (const v of [s.fiscalRoom, s.cbIndependence, s.pressFreedom, s.corruption]) {
				expect(v).toBeGreaterThanOrEqual(0);
				expect(v).toBeLessThanOrEqual(1);
			}
			expect(s.gdpWeight).toBeGreaterThan(0);
		}
		expect(gdpTotal()).toBeCloseTo(1, 2);
	});
});
