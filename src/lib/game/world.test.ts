import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './content/countries';
import { statsFor } from './content/stats';
import { phaseFor } from './phases';
import { createWorld } from './world';

const world = (seed = 1) =>
	createWorld({
		seed,
		countries: COUNTRIES,
		links: {} as never,
		stats: (n) => statsFor(n, 1, seed)
	});

describe('createWorld', () => {
	it('creates one country per row, already in the phase its numbers imply', () => {
		const w = world();
		expect(Object.keys(w.countries)).toHaveLength(COUNTRIES.length);
		// Starting calm regardless of the numbers handed out a free insight burst
		// on day one, so the phase is derived at creation instead.
		for (const name of Object.keys(w.countries)) {
			expect(w.countries[name].phase).toBe(phaseFor(w.countries[name]));
		}
		expect(w.countries['Argentina'].trueInflation).toBeGreaterThan(100);
		expect(w.day).toBe(0);
	});

	it('opens every currency at par, with no devaluation and no dollarisation', () => {
		const w = world();
		expect(w.euroFx).toBe(100);
		for (const c of Object.values(w.countries)) {
			expect(c.fx, c.id).toBe(100);
			expect(c.officialFx, c.id).toBe(100);
			expect(c.depreciation, c.id).toBe(0);
			expect(c.dollarization, c.id).toBeGreaterThanOrEqual(0);
			expect(c.dollarization, c.id).toBeLessThanOrEqual(1);
		}
	});

	it('opens with expectations at today’s inflation and a matching rate', () => {
		const built = world();
		for (const c of Object.values(built.countries)) {
			expect(c.expectedInflation, c.id).toBeCloseTo(c.trueInflation, 6);
			expect(Number.isFinite(c.policyRate), c.id).toBe(true);
		}
		// Argentina opens in crisis, so its bank cannot be at a calm 2%.
		expect(built.countries['Argentina'].policyRate).toBeGreaterThan(10);
	});

	it('opens at potential, with unemployment that matches the inflation', () => {
		const built = world();
		for (const c of Object.values(built.countries)) {
			expect(c.outputGap, c.id).toBe(0);
			expect(c.unemployment, c.id).toBeGreaterThanOrEqual(5);
			expect(c.unemployment, c.id).toBeLessThanOrEqual(25);
		}
		expect(built.countries['Switzerland'].unemployment).toBeCloseTo(5, 1);
		expect(built.countries['Argentina'].unemployment).toBeGreaterThan(7);
	});

	it('is deterministic for a seed', () => {
		expect(JSON.stringify(world(5))).toBe(JSON.stringify(world(5)));
		expect(JSON.stringify(world(5))).not.toBe(JSON.stringify(world(6)));
	});

	it('gives every country finite, non-negative numbers', () => {
		for (const c of Object.values(world().countries)) {
			for (const [key, value] of Object.entries(c)) {
				if (typeof value === 'number') expect(Number.isFinite(value), `${c.id}.${key}`).toBe(true);
			}
			expect(c.currencyPressure).toBeGreaterThanOrEqual(0);
		}
	});
});
