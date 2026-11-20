import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './countries';

const TIER_1 = [
	'United States of America',
	'China',
	'Germany',
	'Japan',
	'India',
	'United Kingdom',
	'France',
	'Brazil',
	'Italy',
	'Canada',
	'Switzerland',
	'Turkey',
];

describe('country rows', () => {
	it('has unique names', () => {
		expect(new Set(COUNTRIES.map((c) => c.name)).size).toBe(COUNTRIES.length);
	});

	it('has exactly the twelve tier 1 economies', () => {
		expect(
			COUNTRIES.filter((c) => c.tier === 1)
				.map((c) => c.name)
				.sort(),
		).toEqual([...TIER_1].sort());
	});

	it('assigns every country a region and a tier', () => {
		for (const c of COUNTRIES) {
			expect(['americas', 'europe', 'africa', 'asia', 'oceania']).toContain(c.region);
			expect([1, 2, 3]).toContain(c.tier);
		}
	});
});
