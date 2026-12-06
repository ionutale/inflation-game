import {
	CAGAN,
	DEBT_EROSION_MAX,
	DEBT_MAX,
	DEBT_RISK,
	EXPECT_LEARNING,
	GROWTH,
	MONEY_BASE,
	NATURAL_UNEMPLOYMENT,
	NEUTRAL_RATE,
	POLICY_MAX,
	REAL_CAP,
	REAL_FLOOR,
	PRESSURE_RISK,
	PRIMARY_DEFICIT,
	TAYLOR_SLOPE,
	UI_COST
} from './balance';
import { CALM_ANCHOR } from './balance';
import type { CountryState } from './types';

/**
 * What a country believes, what its bank charges, and what it owes.
 *
 * Expectations learn from the published number — not the truth — so a lie buys
 * time. The policy rate is a Taylor rule scaled by independence, so a captured
 * bank runs a negative real rate and cannot disinflate. Debt moves with the real
 * cost of borrowing, the primary deficit and the inflation tax.
 */

function finite(value: number): number {
	return Number.isFinite(value) ? value : 0;
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

/** Where expectations are heading, given how much the bank is believed. */
export function expectationTarget(country: CountryState, credibility: number): number {
	const anchor = clamp(finite(country.cbIndependence) * clamp(credibility, 0, 100) / 100, 0, 1);
	const published = Math.max(0, finite(country.perceivedInflation));
	return published * (1 - anchor) + CALM_ANCHOR * anchor;
}

/** The central bank's rate: a Taylor rule, tempered by how captured it is. */
export function policyFor(expected: number, cbIndependence: number): number {
	const gap = Math.max(0, finite(expected)) - CALM_ANCHOR;
	const rate = NEUTRAL_RATE + clamp(cbIndependence, 0, 1) * TAYLOR_SLOPE * gap;
	return clamp(finite(rate), 0, POLICY_MAX);
}

export function realRateOf(policy: number, expected: number): number {
	return finite(policy) - Math.max(0, finite(expected));
}

/** How much of its stabilising power the bank keeps, given the real rate. */
export function realStabiliserFactor(real: number): number {
	return Math.min(REAL_CAP, Math.max(REAL_FLOOR, 1 + finite(real) / 50));
}

/**
 * Inflation-tax revenue, percent of GDP per year. Money demand falls with
 * expected inflation (Cagan), so revenue peaks near 50% and then declines.
 */
export function inflationTax(expected: number): number {
	const rate = Math.max(0, finite(expected)) / 100;
	return rate * MONEY_BASE * Math.exp(-CAGAN * rate);
}

/** Extra interest a country pays for its debt and its currency pressure. */
export function riskPremium(country: CountryState): number {
	const debt = clamp(finite(country.debtToGdp), 0, DEBT_MAX);
	return (
		Math.max(0, debt - 60) * DEBT_RISK +
		Math.max(0, Math.min(1, finite(country.currencyPressure))) * PRESSURE_RISK
	);
}

/** The nominal interest bill, percent of GDP per year. */
export function interestBurden(country: CountryState): number {
	const debt = clamp(finite(country.debtToGdp), 0, DEBT_MAX);
	return (debt * (Math.max(0, finite(country.policyRate)) + riskPremium(country))) / 100;
}

/** One day of beliefs, rates and debt. */
export function stepMacro(country: CountryState, credibility: number): CountryState {
	const target = expectationTarget(country, credibility);
	const expected = Math.max(
		0,
		finite(country.expectedInflation) + (target - finite(country.expectedInflation)) * EXPECT_LEARNING
	);
	const policy = policyFor(expected, country.cbIndependence);
	const real = realRateOf(policy, expected);

	const debt = clamp(finite(country.debtToGdp), 0, DEBT_MAX);
	const risk = riskPremium(country);

	const seigniorage = inflationTax(expected);
	// Automatic stabilisers: a jobs crisis widens the deficit without a decision.
	const jobless = clamp((finite(country.unemployment) - NATURAL_UNEMPLOYMENT) / 10, 0, 2);
	const primary =
		PRIMARY_DEFICIT * (1 - clamp(finite(country.fiscalRoom), 0, 1)) + UI_COST * jobless;
	// Nominal rates are not the debt arithmetic: GDP inflates too. The burden is
	// the real rate plus the risk spread, minus real growth.
	// Much debt is indexed or foreign-currency: inflation cannot wipe the whole
	// stock, so erosion is capped. Otherwise printing would be its own reward.
	const burden = Math.max(-DEBT_EROSION_MAX, real + risk) - GROWTH;
	const nextDebt = clamp(debt + (debt * burden) / 100 / 365 + (primary - seigniorage) / 365, 0, DEBT_MAX);

	return {
		...country,
		expectedInflation: expected,
		policyRate: policy,
		debtToGdp: nextDebt
	};
}
