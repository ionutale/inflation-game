import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './content/countries';
import { statsFor } from './content/stats';
import { createWorld } from './world';

const world = (seed = 1) =>
	createWorld({
		seed,
		countries: COUNTRIES,
		links: {} as never,
		stats: (n) => statsFor(n, 1, seed)
	});

describe('createWorld', () => {
	it('creates one country per row, all calm, with its starting inflation', () => {
		const w = world();
		expect(Object.keys(w.countries)).toHaveLength(COUNTRIES.length);
		for (const name of Object.keys(w.countries)) expect(w.countries[name].phase).toBe('calm');
		expect(w.countries['Argentina'].trueInflation).toBeGreaterThan(100);
		expect(w.day).toBe(0);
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
