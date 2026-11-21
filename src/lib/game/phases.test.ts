import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './content/countries';
import { statsFor } from './content/stats';
import { tickCountry } from './economy';
import { applyPhases, collapseEstimate } from './phases';
import type { CountryState } from './types';
import { createWorld } from './world';

const world = createWorld({
	seed: 1,
	countries: COUNTRIES,
	links: {} as never,
	stats: (name) => statsFor(name, 1, 1)
});

const base = (over: Partial<CountryState> = {}): CountryState => ({
	id: 'Testland',
	phase: 'calm',
	trueInflation: 3,
	perceivedInflation: 3,
	wageIndexation: 0.2,
	capture: 0,
	currencyPressure: 0.1,
	reserves: 6,
	debtToGdp: 90,
	fiscalRoom: 0.4,
	cbIndependence: 0.7,
	pressFreedom: 0.7,
	corruption: 0.3,
	unrest: 0.1,
	collapseInDays: null,
	gdpWeight: 0.001,
	daysInPhase: 0,
	externalPressure: 0,
	...over
});

const ORDER = ['calm', 'warming', 'acute', 'run', 'default', 'fallen'] as const;

describe('phases', () => {
	it('is monotonic — a country never gets better on its own', () => {
		let c = base({ trueInflation: 3, currencyPressure: 0.1 });
		const seen = [c.phase];
		for (let i = 0; i < 600; i++) {
			c = applyPhases(tickCountry(c, 0.001, world), c.daysInPhase);
			seen.push(c.phase);
		}
		const indices = seen.map((p) => ORDER.indexOf(p));
		expect(indices).toEqual([...indices].sort((a, b) => a - b));
	});

	it('falls after a currency run and enough days in default', () => {
		const running = applyPhases(base({ currencyPressure: 0.95, reserves: 2 }), 0);
		expect(running.phase).toBe('run');

		const defaulted = applyPhases(base({ currencyPressure: 1, reserves: 0 }), 0);
		expect(defaulted.phase).toBe('default');
		expect(applyPhases(defaulted, 121).phase).toBe('fallen');
	});

	it('estimates collapse only when there is a rate to extrapolate', () => {
		expect(collapseEstimate(base({ currencyPressure: 0.2, trueInflation: 120 }))).toBeGreaterThan(0);
		expect(collapseEstimate(base({ currencyPressure: 1 }))).toBeNull();
		expect(collapseEstimate(base({ trueInflation: 0, debtToGdp: 10, cbIndependence: 1 }))).toBeNull();
	});
});
