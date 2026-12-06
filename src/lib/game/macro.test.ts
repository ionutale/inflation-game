import { describe, expect, it } from 'vitest';
import {
	expectationTarget,
	inflationTax,
	interestBurden,
	policyFor,
	realRateOf,
	realStabiliserFactor,
	stepMacro
} from './macro';
import type { CountryState } from './types';

const base = (over: Partial<CountryState> = {}): CountryState => ({
	id: 'Testland',
	phase: 'acute',
	trueInflation: 120,
	perceivedInflation: 120,
	wageIndexation: 0.4,
	capture: 0,
	currencyPressure: 0.6,
	reserves: 4,
	debtToGdp: 90,
	fiscalRoom: 0.4,
	cbIndependence: 0.35,
	pressFreedom: 0.6,
	corruption: 0.4,
	unrest: 0.3,
	collapseInDays: null,
	gdpWeight: 0.01,
	daysInPhase: 0,
	externalPressure: 0,
	fx: 100,
	officialFx: 100,
	dollarization: 0,
	depreciation: 0,
	devaluation: 0,
	expectedInflation: 120,
	policyRate: 2,
	outputGap: 0,
	unemployment: 7,
	fxRegime: 'float',
	controls: false,
	imfUntil: 0,
	pushedUntil: 0,
	pushBacklog: 0,
	pushCooldownUntil: 0,
	...over
});

describe('expectations', () => {
	it('are pulled toward the published number', () => {
		const c = base({ expectedInflation: 40, perceivedInflation: 120, cbIndependence: 0 });
		const next = stepMacro(c, 100);
		expect(next.expectedInflation).toBeGreaterThan(40);
		expect(next.expectedInflation).toBeLessThan(120);
	});

	it('are anchored by a credible central bank', () => {
		const credible = expectationTarget(base({ cbIndependence: 0.95 }), 100);
		const captured = expectationTarget(base({ cbIndependence: 0.05 }), 100);
		expect(credible).toBeLessThan(10);
		expect(captured).toBeGreaterThan(90);
	});

	it('anchor less when the world has lost faith', () => {
		const high = expectationTarget(base({ cbIndependence: 0.95 }), 100);
		const low = expectationTarget(base({ cbIndependence: 0.95 }), 10);
		expect(low).toBeGreaterThan(high);
	});
});

describe('the policy rate', () => {
	it('is a Taylor rule, tempered by independence', () => {
		expect(policyFor(100, 0.05)).toBeLessThan(15);
		expect(policyFor(100, 0.95)).toBeGreaterThan(120);
	});

	it('leaves a captured bank with a deeply negative real rate', () => {
		const expected = 100;
		const real = realRateOf(policyFor(expected, 0.05), expected);
		expect(real).toBeLessThan(-80);
	});

	it('gives a credible bank a positive real rate in a crisis', () => {
		const expected = 100;
		expect(realRateOf(policyFor(expected, 0.95), expected)).toBeGreaterThan(20);
	});
});

describe('the real-rate multiplier on stabilisation', () => {
	it('floors, passes through, and caps', () => {
		expect(realStabiliserFactor(-300)).toBe(0.25);
		expect(realStabiliserFactor(0)).toBe(1);
		expect(realStabiliserFactor(100)).toBe(2);
	});
});

describe('the inflation tax', () => {
	it('peaks in the middle and falls at both ends', () => {
		const low = inflationTax(10);
		const peak = inflationTax(50);
		const extreme = inflationTax(200);
		expect(peak).toBeGreaterThan(low);
		expect(peak).toBeGreaterThan(extreme);
	});
});

describe('the fiscal step', () => {
	it('grows debt when the real rate beats growth', () => {
		const c = base({
			debtToGdp: 100,
			expectedInflation: 2,
			perceivedInflation: 2,
			cbIndependence: 0.5,
			currencyPressure: 0.9,
			fiscalRoom: 0.5
		});
		const next = stepMacro(c, 100);
		expect(next.debtToGdp).toBeGreaterThan(100);
	});

	it('erodes debt when inflation makes the real rate deeply negative', () => {
		const c = base({
			debtToGdp: 120,
			expectedInflation: 400,
			perceivedInflation: 400,
			cbIndependence: 0.05,
			currencyPressure: 0.8,
			fiscalRoom: 0.2
		});
		const next = stepMacro(c, 50);
		expect(next.debtToGdp).toBeLessThan(120);
	});

	it('charges more interest as debt and pressure rise', () => {
		const heavy = base({ debtToGdp: 160, policyRate: 20, currencyPressure: 0.8 });
		const light = base({ debtToGdp: 40, policyRate: 20, currencyPressure: 0.1 });
		expect(interestBurden(heavy)).toBeGreaterThan(interestBurden(light));
	});

	it('cannot erase debt faster than the erosion cap, however high inflation runs', () => {
		let c = base({
			debtToGdp: 120,
			expectedInflation: 400,
			perceivedInflation: 400,
			cbIndependence: 0.05,
			currencyPressure: 0.8,
			fiscalRoom: 0.2
		});
		for (let day = 0; day < 365; day++) c = stepMacro(c, 50);
		expect(c.debtToGdp).toBeGreaterThan(80);
	});

	it('widens the deficit when unemployment rises', () => {
		const run = (unemployment: number) => {
			let c = base({
				debtToGdp: 100,
				expectedInflation: 2.5,
				perceivedInflation: 2.5,
				cbIndependence: 0.5,
				currencyPressure: 0.1,
				fiscalRoom: 0.5,
				unemployment
			});
			for (let day = 0; day < 365; day++) c = stepMacro(c, 100);
			return c.debtToGdp;
		};
		expect(run(20)).toBeGreaterThan(run(5));
	});

	it('keeps debt bounded and finite', () => {
		const next = stepMacro(base({ debtToGdp: 399, fiscalRoom: 0 }), 100);
		expect(Number.isFinite(next.debtToGdp)).toBe(true);
		expect(next.debtToGdp).toBeLessThanOrEqual(400);
		expect(next.debtToGdp).toBeGreaterThanOrEqual(0);
	});

	it('sets a rate that reflects the bank it has', () => {
		const captured = stepMacro(base({ cbIndependence: 0.05 }), 100);
		const credible = stepMacro(base({ cbIndependence: 0.95 }), 100);
		expect(captured.policyRate).toBeLessThan(credible.policyRate);
		expect(captured.policyRate - captured.expectedInflation).toBeLessThan(0);
	});
});
