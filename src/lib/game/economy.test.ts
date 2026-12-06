import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './content/countries';
import { statsFor } from './content/stats';
import { tickCountry } from './economy';
import { applyPhases } from './phases';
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

const openState = { ...world, openness: { Testland: 1 }, euroFx: 100 };

describe('currency reaches prices', () => {
	it('adds more inflation when the currency is sliding', () => {
		const calm = tickCountry(base({ currencyPressure: 0.2, reserves: 8 }), 0.001, openState, 0);
		const sliding = tickCountry(
			base({ currencyPressure: 1, reserves: 1.5, trueInflation: 3, perceivedInflation: 3 }),
			0.001,
			openState,
			0
		);
		expect(sliding.trueInflation).toBeGreaterThan(calm.trueInflation);
	});

	it('publishes less than the truth when the official rate is defended', () => {
		const after = tickCountry(
			base({ fxRegime: 'peg', currencyPressure: 1, reserves: 1.5, capture: 0 }),
			0.001,
			openState,
			0
		);
		expect(after.fx).toBeGreaterThan(after.officialFx);
		expect(after.perceivedInflation).toBeLessThan(after.trueInflation - 0.5);
	});

	it('passes a one-off devaluation into prices in full', () => {
		const calm = tickCountry(
			base({ pushedUntil: 200, pushBacklog: 0, devaluation: 0 }),
			0.001,
			openState,
			0
		);
		const broken = tickCountry(
			base({ pushedUntil: 200, pushBacklog: 0, devaluation: 35 }),
			0.001,
			openState,
			0
		);
		expect(broken.trueInflation).toBeGreaterThan(calm.trueInflation + 10);
		expect(broken.devaluation).toBe(0);
	});

	it('breaks a peg before the country defaults', () => {
		let country = base({
			fxRegime: 'peg',
			currencyPressure: 1,
			reserves: 1.06,
			pushedUntil: 300
		});
		let sawBreak = false;
		for (let day = 0; day < 5; day++) {
			country = tickCountry(country, 0.001, { ...openState, day }, 0);
			const phased = applyPhases(country, country.daysInPhase);
			if (phased.fxRegime === 'float') {
				sawBreak = true;
				expect(phased.phase, 'phase at break').not.toBe('default');
				expect(phased.phase).not.toBe('fallen');
			}
			country = phased;
		}
		expect(sawBreak).toBe(true);
	});

	it('dollarises through a crisis and unwinds slowly afterwards', () => {
		let country = base({ currencyPressure: 0.9, reserves: 1.2, pushedUntil: 400 });
		for (let day = 0; day < 30; day++) {
			country = tickCountry(country, 0.001, { ...openState, day }, 0);
		}
		const peak = country.dollarization;
		expect(peak).toBeGreaterThan(0.1);

		country = { ...country, currencyPressure: 0.1, reserves: 8, pushedUntil: 0 };
		for (let day = 0; day < 60; day++) {
			country = tickCountry(country, 0.001, { ...openState, day }, 0);
		}
		expect(country.dollarization).toBeLessThan(peak);
		expect(country.dollarization).toBeGreaterThanOrEqual(0);
	});

	it('lets wages chase expectations, not the truth', () => {
		const calm = tickCountry(
			base({ pushedUntil: 200, wageIndexation: 0.8, expectedInflation: 5, trueInflation: 100 }),
			0.001,
			openState,
			0
		);
		const expectant = tickCountry(
			base({ pushedUntil: 200, wageIndexation: 0.8, expectedInflation: 200, trueInflation: 100 }),
			0.001,
			openState,
			0
		);
		expect(expectant.trueInflation).toBeGreaterThan(calm.trueInflation + 1);
	});

	it('disinflates worse when the bank has been captured', () => {
		let captured = base({
			cbIndependence: 0.05,
			pushedUntil: 400,
			expectedInflation: 300,
			trueInflation: 300,
			perceivedInflation: 300,
			wageIndexation: 0.6
		});
		let credible = base({
			cbIndependence: 0.95,
			pushedUntil: 400,
			expectedInflation: 300,
			trueInflation: 300,
			perceivedInflation: 300,
			wageIndexation: 0.6
		});
		for (let day = 0; day < 60; day++) {
			const state = { ...openState, day };
			captured = tickCountry(captured, 0.001, state, 0);
			credible = tickCountry(credible, 0.001, state, 0);
		}
		expect(captured.trueInflation).toBeGreaterThan(credible.trueInflation);
	});

	it('stabilises less when high expectations push the real rate negative', () => {
		const low = tickCountry(
			base({
				pushedUntil: 200,
				wageIndexation: 0,
				capture: 0,
				perceivedInflation: 100,
				expectedInflation: 30
			}),
			0.001,
			openState,
			0
		);
		const high = tickCountry(
			base({
				pushedUntil: 200,
				wageIndexation: 0,
				capture: 0,
				perceivedInflation: 100,
				expectedInflation: 300
			}),
			0.001,
			openState,
			0
		);
		expect(high.trueInflation).toBeGreaterThan(low.trueInflation);
	});

	it('cools the wage spiral when unemployment is high', () => {
		const tight = tickCountry(
			base({ pushedUntil: 200, wageIndexation: 0.9, expectedInflation: 100, unemployment: 5 }),
			0.001,
			openState,
			0
		);
		const slack = tickCountry(
			base({ pushedUntil: 200, wageIndexation: 0.9, expectedInflation: 100, unemployment: 20 }),
			0.001,
			openState,
			0
		);
		expect(slack.trueInflation).toBeLessThan(tight.trueInflation);
	});

	it('adds unrest when people have no work', () => {
		const calm = tickCountry(base({ unemployment: 5 }), 0.001, openState, 0);
		const grim = tickCountry(base({ unemployment: 20 }), 0.001, openState, 0);
		expect(grim.unrest).toBeGreaterThan(calm.unrest);
	});

	it('updates jobs when inflation undershoots expectations', () => {
		let country = base({
			pushedUntil: 0,
			expectedInflation: 60,
			trueInflation: 10,
			unemployment: 6
		});
		let peak = country.unemployment;
		for (let day = 0; day < 120; day++) {
			country = tickCountry(country, 0.001, { ...openState, day }, 0);
			peak = Math.max(peak, country.unemployment);
		}
		expect(peak).toBeGreaterThan(7);
		expect(country.outputGap).toBeLessThan(1);
		expect(country.outputGap).toBeLessThan(0);
	});

	it('updates beliefs, rates and debt once a day', () => {
		const after = tickCountry(base(), 0.001, openState, 0);
		expect(Number.isFinite(after.expectedInflation)).toBe(true);
		expect(Number.isFinite(after.policyRate)).toBe(true);
		expect(Number.isFinite(after.debtToGdp)).toBe(true);
	});

	it('makes printing buy less once the economy has dollarised', () => {
		const local = tickCountry(
			base({ pushedUntil: 100, pushBacklog: 40, dollarization: 0 }),
			0.001,
			openState,
			0
		);
		const foreign = tickCountry(
			base({ pushedUntil: 100, pushBacklog: 40, dollarization: 0.9 }),
			0.001,
			openState,
			0
		);
		expect(local.trueInflation).toBeGreaterThan(foreign.trueInflation);
	});
});

describe('tickCountry', () => {
	it('leaves a calm, well-run country roughly where it was', () => {
		let c = base();
		for (let i = 0; i < 100; i++) c = tickCountry(c, 0.001, world);
		expect(c.trueInflation).toBeGreaterThan(1);
		expect(c.trueInflation).toBeLessThan(6);
	});

	it('spirals when indexation is high', () => {
		// Spiralling requires the player to still be printing into it.
		let c = base({ trueInflation: 30, wageIndexation: 0.9, cbIndependence: 0.2, pushedUntil: 999 });
		for (let i = 0; i < 200; i++) c = tickCountry(c, 0.001, world);
		expect(c.trueInflation).toBeGreaterThan(60);
	});

	it('never produces NaN or Infinity with zero reserves and zero gdp', () => {
		const c = tickCountry(base({ reserves: 0, currencyPressure: 1, debtToGdp: 300 }), 0, world);
		for (const v of Object.values(c)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
	});

	it('separates perceived from true inflation once captured', () => {
		const c = tickCountry(base({ trueInflation: 40, capture: 1, pressFreedom: 0 }), 0.001, world);
		expect(c.perceivedInflation).toBeLessThan(c.trueInflation);
	});

	it('raises unrest as inflation rises', () => {
		const before = base({ trueInflation: 5, unrest: 0.1 });
		const after = tickCountry({ ...before, trueInflation: 120 }, 0.001, world);
		expect(after.unrest).toBeGreaterThan(before.unrest);
	});

	it('turns a backlog of printed money into inflation, a slice a day', () => {
		const after = tickCountry(base({ pushBacklog: 200 }), 0.001, world);
		expect(after.trueInflation).toBeGreaterThan(base().trueInflation);
		expect(after.pushBacklog).toBeLessThan(200);
		expect(after.pushBacklog).toBeGreaterThan(150);
	});
});

describe('push limits', () => {
	it('cannot nuke a tiny economy in one tick', () => {
		const tiny = base({ trueInflation: 5 });
		const after = tickCountry(tiny, 0.0001, world, 5);
		expect(after.trueInflation).toBeLessThan(5 + 30);
	});
});

describe('concealment is an allocation', () => {
	it('does nothing for a country you never captured', () => {
		const uncaptured = tickCountry(base({ trueInflation: 60, capture: 0 }), 0.001, world, 0, {
			capture: 0.6,
			push: 0,
			spread: 0,
			indexation: 0,
			conceal: 0,
			shield: 0
		});
		expect(uncaptured.perceivedInflation).toBeCloseTo(uncaptured.trueInflation, 6);
	});

	it('hides more where the office was bought', () => {
		const plain = tickCountry(base({ trueInflation: 60, capture: 0.4 }), 0.001, world);
		const improved = tickCountry(base({ trueInflation: 60, capture: 0.4 }), 0.001, world, 0, {
			capture: 0.5,
			push: 0,
			spread: 0,
			indexation: 0,
			conceal: 0,
			shield: 0
		});
		expect(improved.perceivedInflation).toBeLessThan(plain.perceivedInflation);
	});
});
