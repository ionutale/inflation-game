import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './content/countries';
import { statsFor } from './content/stats';
import { spreadOnce } from './spread';
import type { TradeLinks } from './trade';
import type { CountryState, WorldState } from './types';
import { createWorld } from './world';

/** Two countries, A linked to B with full weight. */
function twoCountryWorld(over: { a?: Partial<CountryState>; b?: Partial<CountryState> } = {}) {
	const state = createWorld({
		seed: 1,
		countries: COUNTRIES,
		links: {} as never,
		stats: (name) => statsFor(name, 1, 1)
	});
	const a = { ...state.countries['Argentina'], id: 'A', ...over.a };
	const b = { ...state.countries['Brazil'], id: 'B', ...over.b };
	state.countries = { A: a, B: b };
	return state as WorldState;
}

const links: TradeLinks = { A: [{ to: 'B', weight: 1 }], B: [{ to: 'A', weight: 1 }] };

describe('spread', () => {
	it('heats a calm neighbour with imported inflation, but does not panic a sound currency', () => {
		const state = twoCountryWorld({
			a: { trueInflation: 300, currencyPressure: 0.9 },
			b: { trueInflation: 2, currencyPressure: 0.05 }
		});
		const after = spreadOnce(state, links, []);
		expect(after.countries['B'].trueInflation).toBeGreaterThan(2);
		// Capital flees *to* a sound currency, so a calm country gains no pressure.
		expect(after.countries['B'].currencyPressure).toBeCloseTo(
			state.countries['B'].currencyPressure,
			6
		);
		// The spread is an influence, not a copy: the calm country stays calmer.
		expect(after.countries['B'].trueInflation).toBeLessThan(after.countries['A'].trueInflation);
	});

	it('drags a fragile neighbour toward the run', () => {
		const state = twoCountryWorld({
			a: { trueInflation: 300, currencyPressure: 0.9 },
			b: { trueInflation: 20, currencyPressure: 0.45 }
		});
		const after = spreadOnce(state, links, []);
		expect(after.countries['B'].currencyPressure).toBeGreaterThan(
			state.countries['B'].currencyPressure
		);
	});

	it('fires the debt shock on the tick a country defaults, once', () => {
		const state = twoCountryWorld({
			a: { phase: 'default', reserves: 0 },
			b: { currencyPressure: 0 }
		});
		const first = spreadOnce(state, links, ['A']);
		expect(first.countries['B'].currencyPressure).toBeGreaterThan(0);
		const second = spreadOnce(first, links, []);
		expect(second.countries['B'].currencyPressure).toBeCloseTo(
			first.countries['B'].currencyPressure,
			6
		);
	});

	it('leaves a country with no links untouched', () => {
		const state = twoCountryWorld({ a: { trueInflation: 400 } });
		const isolated = spreadOnce(state, { A: [], B: [{ to: 'A', weight: 1 }] }, []);
		expect(isolated.countries['A'].trueInflation).toBeCloseTo(400, 6);
	});
});
