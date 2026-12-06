import { describe, expect, it } from 'vitest';
import {
	annualDepreciation,
	premiumOf,
	stepCurrency,
	stepEuroFx
} from './fx';
import type { CountryState } from './types';

const base = (over: Partial<CountryState> = {}): CountryState => ({
	id: 'Testland',
	phase: 'acute',
	trueInflation: 40,
	perceivedInflation: 40,
	wageIndexation: 0.3,
	capture: 0,
	currencyPressure: 0.5,
	reserves: 5,
	debtToGdp: 60,
	fiscalRoom: 0.5,
	cbIndependence: 0.5,
	pressFreedom: 0.5,
	corruption: 0.3,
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
	expectedInflation: 3,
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

describe('annualDepreciation', () => {
	it('is a slow crawl in calm', () => {
		const value = annualDepreciation(
			base({ currencyPressure: 0.2, reserves: 8, trueInflation: 5 }),
			100
		);
		expect(value).toBeCloseTo(4, 0);
	});

	it('accelerates through warming and acute', () => {
		const warming = annualDepreciation(base({ currencyPressure: 0.55, trueInflation: 5 }), 100);
		const acute = annualDepreciation(
			base({ currencyPressure: 0.8, reserves: 3, trueInflation: 5 }),
			100
		);
		expect(warming).toBeGreaterThan(8);
		expect(warming).toBeLessThan(13);
		expect(acute).toBeGreaterThan(40);
		expect(acute).toBeLessThan(60);
	});

	it('runs past 800% when import cover is gone', () => {
		const value = annualDepreciation(
			base({ currencyPressure: 1, reserves: 0.8, trueInflation: 5 }),
			100
		);
		expect(value).toBeGreaterThan(800);
	});

	it('follows established inflation instead of waiting for pressure', () => {
		const low = annualDepreciation(base({ currencyPressure: 0.2, trueInflation: 5 }), 100);
		const high = annualDepreciation(base({ currencyPressure: 0.2, trueInflation: 274 }), 100);
		expect(high).toBeGreaterThan(low + 50);
	});

	it('adds a world risk premium when credibility breaks', () => {
		const calm = annualDepreciation(base({ currencyPressure: 0.6 }), 100);
		const scared = annualDepreciation(base({ currencyPressure: 0.6 }), 20);
		expect(scared).toBeGreaterThan(calm);
	});
});

describe('stepCurrency', () => {
	it('moves a float and keeps the official rate honest', () => {
		const after = stepCurrency(base({ currencyPressure: 0.8, reserves: 3 }), 100, 100);
		expect(after.fx).toBeGreaterThan(100);
		expect(after.officialFx).toBe(after.fx);
		expect(after.depreciation).toBeGreaterThan(0);
		expect(premiumOf(after)).toBe(0);
	});

	it('holds a peg while spending cover, then breaks it before default', () => {
		const held = stepCurrency(
			base({ fxRegime: 'peg', currencyPressure: 0.8, reserves: 5, officialFx: 100 }),
			100,
			100
		);
		expect(held.fxRegime).toBe('peg');
		expect(held.officialFx).toBe(100);
		expect(held.fx).toBeGreaterThan(100);
		expect(held.reserves).toBeLessThan(5);
		expect(premiumOf(held)).toBeGreaterThan(0);

		const broken = stepCurrency(
			base({ fxRegime: 'peg', currencyPressure: 0.8, reserves: 1 }),
			100,
			100
		);
		expect(broken.fxRegime).toBe('float');
		expect(broken.officialFx).toBeCloseTo(135, 0);
		expect(broken.reserves).toBeGreaterThan(0);
		expect(broken.phase).not.toBe('default');
		expect(broken.depreciation).toBeGreaterThan(1000);
		// The one-off loss is carried to prices, not squeezed into one capped day.
		expect(broken.devaluation).toBeCloseTo(35, 0);

		const late = stepCurrency(
			base({ fxRegime: 'peg', currencyPressure: 0.8, reserves: 1.05 }),
			100,
			100
		);
		expect(late.fxRegime).toBe('float');
	});

	it('freezes the official rate under capital controls', () => {
		const after = stepCurrency(
			base({ controls: true, currencyPressure: 0.9, reserves: 2 }),
			100,
			100
		);
		expect(after.officialFx).toBe(100);
		expect(after.fx).toBeGreaterThan(100);
		expect(premiumOf(after)).toBeGreaterThan(0);
	});

	it('moves euro members with the shared euro and never devalues them', () => {
		const after = stepCurrency(
			base({ fxRegime: 'euro', currencyPressure: 4, reserves: 0.2 }),
			0,
			118
		);
		expect(after.fx).toBe(118);
		expect(after.officialFx).toBe(118);
		expect(after.depreciation).toBeCloseTo(6570, 0);
	});

	it('freezes a dollarised economy', () => {
		const after = stepCurrency(
			base({ fxRegime: 'dollarized', fx: 100, officialFx: 100, dollarization: 1 }),
			0,
			300
		);
		expect(after.fx).toBe(100);
		expect(after.officialFx).toBe(100);
		expect(after.depreciation).toBe(0);
		expect(after.dollarization).toBe(1);
	});

	it('keeps every number finite and the premium non-negative', () => {
		for (const pressure of [0, 0.5, 1, 5]) {
			const after = stepCurrency(base({ currencyPressure: pressure }), 0, 100);
			for (const value of [after.fx, after.officialFx, after.depreciation]) {
				expect(Number.isFinite(value)).toBe(true);
			}
			expect(premiumOf(after)).toBeGreaterThanOrEqual(0);
		}
	});
});

describe('stepEuroFx', () => {
	const member = (pressure: number) =>
		base({ id: 'Germany', fxRegime: 'euro', currencyPressure: pressure, gdpWeight: 0.1 });

	it('crawls when the euro area is calm', () => {
		const next = stepEuroFx(100, { Germany: member(0.2) }, 100);
		expect(next).toBeGreaterThan(100);
		expect(next).toBeLessThan(101);
	});

	it('weakens when a euro member is under pressure', () => {
		const calm = stepEuroFx(100, { Germany: member(0.2) }, 100);
		const hot = stepEuroFx(100, { Germany: member(1) }, 100);
		expect(hot).toBeGreaterThan(calm);
	});

	it('moves with a member’s inflation, not only its pressure', () => {
		const calm = stepEuroFx(100, { Germany: member(0.5) }, 100);
		const inflating = stepEuroFx(
			100,
			{ Germany: { ...member(0.5), trueInflation: 300 } },
			100
		);
		expect(inflating).toBeGreaterThan(calm + 0.1);
	});

	it('ignores non-members', () => {
		expect(
			stepEuroFx(100, { Argentina: base({ currencyPressure: 1 }) }, 100)
		).toBeCloseTo(100.01, 2);
	});
});
