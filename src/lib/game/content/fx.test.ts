import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './countries';
import { FX_REGIME, regimeOf } from './fx';

describe('currency regimes', () => {
	it('names only countries the map actually has', () => {
		const names = new Set(COUNTRIES.map((c) => c.name));
		for (const name of Object.keys(FX_REGIME)) {
			expect(names.has(name), name).toBe(true);
		}
	});

	it('assigns the regimes the world really has', () => {
		expect(regimeOf('Germany')).toBe('euro');
		expect(regimeOf('Kosovo')).toBe('euro');
		expect(regimeOf('Ecuador')).toBe('dollarized');
		expect(regimeOf('Denmark')).toBe('peg');
		expect(regimeOf('Bosnia and Herz.')).toBe('peg');
		expect(regimeOf('Argentina')).toBe('float');
		expect(regimeOf('Nigeria')).toBe('float');
	});

	it('resolves every country to exactly one regime', () => {
		const allowed = new Set(['float', 'peg', 'euro', 'dollarized']);
		for (const country of COUNTRIES) {
			expect(allowed.has(regimeOf(country.name)), country.name).toBe(true);
		}
	});

	it('covers the euro area as the map holds it', () => {
		const euro = Object.entries(FX_REGIME)
			.filter(([, regime]) => regime === 'euro')
			.map(([name]) => name);
		expect(euro).toHaveLength(21);
		expect(euro).toContain('Germany');
		expect(euro).not.toContain('Malta');
	});
});
