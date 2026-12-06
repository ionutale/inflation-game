import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './content/countries';
import { statsFor } from './content/stats';
import { tickCountry } from './economy';
import { applyPhases, collapseEstimate, phaseProgress } from './phases';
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
	controls: false,
	imfUntil: 0,
	pushedUntil: 0,
	pushBacklog: 0,
	pushCooldownUntil: 0,
	fx: 100,
	officialFx: 100,
	dollarization: 0,
	depreciation: 0,
	devaluation: 0,
	expectedInflation: 3,
	policyRate: 2,
	outputGap: 0,
	unemployment: 6,
	fxRegime: 'float',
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

	it('counts down to a default only while reserves are actually draining', () => {
		// Below a run the reserves hold: no drain, so no countdown.
		expect(collapseEstimate(base({ currencyPressure: 0.3 }))).toBeNull();
		expect(collapseEstimate(base({ currencyPressure: 1, reserves: 6 }))).toBe(120);
		expect(collapseEstimate(base({ phase: 'default' }))).toBeNull();
	});

	it('counts down from pressure when that comes first', () => {
		const soon = base({ currencyPressure: 0.9, trueInflation: 400, reserves: 60 });
		expect(collapseEstimate(soon)).toBeLessThan(30);
	});
});

describe('phase progress', () => {
	it('sits near the start of a calm country and at the end of a fallen one', () => {
		expect(phaseProgress(base({ phase: 'calm', trueInflation: 1, currencyPressure: 0.02 })).overall).toBeLessThan(0.1);
		expect(phaseProgress(base({ phase: 'fallen' })).overall).toBe(1);
	});

	it('moves continuously inside a phase', () => {
		const early = phaseProgress(base({ phase: 'acute', currencyPressure: 0.65, trueInflation: 25 }));
		const late = phaseProgress(base({ phase: 'acute', currencyPressure: 0.95, trueInflation: 25 }));
		expect(late.fraction).toBeGreaterThan(early.fraction);
		expect(late.overall).toBeGreaterThan(early.overall);
	});
});
