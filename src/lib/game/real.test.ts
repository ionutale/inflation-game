import { describe, expect, it } from 'vitest';
import { stepReal } from './real';
import type { CountryState } from './types';

const base = (over: Partial<CountryState> = {}): CountryState => ({
	id: 'Testland',
	phase: 'acute',
	trueInflation: 20,
	perceivedInflation: 20,
	wageIndexation: 0.4,
	capture: 0,
	currencyPressure: 0.5,
	reserves: 4,
	debtToGdp: 80,
	fiscalRoom: 0.5,
	cbIndependence: 0.5,
	pressFreedom: 0.6,
	corruption: 0.4,
	unrest: 0.2,
	collapseInDays: null,
	gdpWeight: 0.01,
	daysInPhase: 0,
	externalPressure: 0,
	fx: 100,
	officialFx: 100,
	dollarization: 0,
	depreciation: 0,
	devaluation: 0,
	expectedInflation: 20,
	policyRate: 2,
	outputGap: 0,
	unemployment: 6,
	fxRegime: 'float',
	controls: false,
	imfUntil: 0,
	pushedUntil: 0,
	pushBacklog: 0,
	pushCooldownUntil: 0,
	...over
});

describe('the real economy', () => {
	it('loses output and jobs when inflation undershoots expectations', () => {
		let after = base();
		for (let day = 0; day < 60; day++) after = stepReal(after, 0, 10, 40);
		expect(after.outputGap).toBeLessThan(-5);
		expect(after.unemployment).toBeGreaterThan(7);
	});

	it('gains output and jobs when inflation overshoots expectations', () => {
		const after = stepReal(base({ unemployment: 8 }), 0, 40, 10);
		expect(after.outputGap).toBeGreaterThan(0);
		expect(after.unemployment).toBeLessThan(8);
	});

	it('adds no demand when inflation is exactly as expected', () => {
		const after = stepReal(base({ outputGap: -4 }), 0, 20, 20);
		expect(after.outputGap).toBeGreaterThan(-4);
		expect(after.outputGap).toBeLessThan(0);
	});

	it('treats high inflation as a supply shock, not a boom', () => {
		const after = stepReal(base({ outputGap: 0 }), 0, 300, 300);
		expect(after.outputGap).toBeLessThan(0);
	});

	it('a 10% real rate costs about two points of output at equilibrium', () => {
		let after = base({ outputGap: 0, unemployment: 5 });
		for (let day = 0; day < 400; day++) after = stepReal(after, 10, 20, 20);
		expect(after.outputGap).toBeLessThan(-1);
		expect(after.outputGap).toBeGreaterThan(-3);
	});

	it('cools with a high real rate', () => {
		const after = stepReal(base(), 20, 20, 20);
		expect(after.outputGap).toBeLessThan(0);
	});

	it('returns to potential when nothing is pushing it', () => {
		const after = stepReal(base({ outputGap: -10 }), 0, 20, 20);
		expect(after.outputGap).toBeGreaterThan(-10);
		expect(after.outputGap).toBeLessThan(0);
	});

	it('clamps gap and unemployment', () => {
		const deep = stepReal(base({ outputGap: 9, unemployment: 39 }), -500, 1000, 0);
		expect(deep.outputGap).toBeLessThanOrEqual(10);
		expect(deep.unemployment).toBeLessThanOrEqual(40);
		const hot = stepReal(base({ outputGap: -14, unemployment: 1 }), 500, 0, 1000);
		expect(hot.outputGap).toBeGreaterThanOrEqual(-15);
		expect(hot.unemployment).toBeGreaterThanOrEqual(0);
	});

	it('never returns a non-finite number', () => {
		const after = stepReal(base(), Number.NaN, Number.NaN, Number.NaN);
		expect(Number.isFinite(after.outputGap)).toBe(true);
		expect(Number.isFinite(after.unemployment)).toBe(true);
	});
});
