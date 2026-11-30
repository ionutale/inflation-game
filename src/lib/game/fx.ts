import {
	FX_CRAWL,
	FX_MAX,
	FX_CRED_RISK,
	FX_INFLATION_GAIN,
	FX_PRESSURE_GAIN,
	FX_RUN_GAIN,
	PEG_BREAK,
	PEG_BREAK_AT,
	PEG_DEFENCE
} from './balance';
import type { CountryId, CountryState } from './types';

/**
 * The price of money, once a day.
 *
 * A currency's market rate slides with pressure and import cover; the official
 * rate is what the state reports. Their gap is the lie the player can see.
 * Everything here is pure and finite by construction.
 */

function finite(value: number): number {
	return Number.isFinite(value) ? value : 0;
}

/** Annualised percent the market rate should lose today. */
export function annualDepreciation(country: CountryState, credibility: number): number {
	const pressure = finite(country.currencyPressure);
	const reserves = finite(country.reserves);
	const dollarization = Math.min(1, Math.max(0, finite(country.dollarization)));

	const crawl = FX_CRAWL;
	const fromPressure = FX_PRESSURE_GAIN * Math.pow(Math.max(0, pressure - 0.4), 2);
	// Prices and the rate are the same fact seen twice: once inflation is
	// established, the currency follows it rather than waiting for pressure.
	const fromInflation = FX_INFLATION_GAIN * Math.max(0, finite(country.trueInflation) - 10);
	const fromRun = FX_RUN_GAIN * Math.max(0, 1 - reserves / 2) * (1 + 3 * dollarization);
	const risk = 1 + FX_CRED_RISK * (Math.max(0, 60 - Math.min(100, Math.max(0, credibility))) / 60);

	return Math.max(0, (crawl + fromPressure + fromInflation + fromRun) * risk);
}

export function premiumOf(country: Pick<CountryState, 'fx' | 'officialFx'>): number {
	if (!Number.isFinite(country.officialFx) || country.officialFx <= 0) return 0;
	return Math.max(0, country.fx / country.officialFx - 1);
}

function moveRate(country: CountryState, annual: number): number {
	const fx = finite(country.fx) > 0 ? country.fx : 100;
	return Math.min(FX_MAX, fx * (1 + annual / 365 / 100));
}

/**
 * One day for one currency. `euroFx` is the shared rate for euro members.
 */
export function stepCurrency(
	country: CountryState,
	credibility: number,
	euroFx: number
): CountryState {
	if (country.fxRegime === 'dollarized') {
		return { ...country, dollarization: 1, depreciation: 0 };
	}

	if (country.fxRegime === 'euro') {
		const shared = finite(euroFx) > 0 ? euroFx : 100;
		const previous = finite(country.fx) > 0 ? country.fx : shared;
		return {
			...country,
			fx: shared,
			officialFx: shared,
			depreciation: Math.max(0, (shared / previous - 1) * 365 * 100),
			dollarization: 0
		};
	}

	// A peg pays for its defence out of cover before the market moves.
	let reserves = finite(country.reserves);
	if (country.fxRegime === 'peg' && country.currencyPressure > 0.5) {
		const effort = (Math.min(1, country.currencyPressure) - 0.5) / 0.5;
		reserves = Math.max(0, reserves - PEG_DEFENCE * effort);
	}

	// Breaking before zero cover keeps a devaluation distinct from a default.
	// One month of cover, measured after the day's own drain, so a peg does not
	// linger a day below the line.
	if (country.fxRegime === 'peg' && reserves <= PEG_BREAK_AT + 0.05) {
		const officialFx = (finite(country.officialFx) > 0 ? country.officialFx : 100) * (1 + PEG_BREAK);
		return {
			...country,
			reserves,
			fx: officialFx,
			officialFx,
			fxRegime: 'float',
			depreciation: PEG_BREAK * 365 * 100,
			devaluation: finite(country.devaluation) + PEG_BREAK * 100
		};
	}

	const annual = annualDepreciation({ ...country, reserves }, credibility);
	const fx = moveRate(country, annual);
	// Controls pin the official rate where it stood; the street keeps its own.
	const officialFx = country.fxRegime === 'peg' || country.controls ? country.officialFx : fx;

	return { ...country, reserves, fx, officialFx, depreciation: annual };
}

/** The euro is one currency: its members' pressure is felt by all of them. */
export function stepEuroFx(
	euroFx: number,
	countries: Record<CountryId, CountryState>,
	credibility: number
): number {
	// Sorted, as everywhere else in the tick: floating-point addition must not
	// depend on the order the state happened to be built in.
	const ids = Object.keys(countries).sort();
	let weight = 0;
	let annual = 0;
	for (const id of ids) {
		const country = countries[id];
		if (country.fxRegime !== 'euro') continue;
		const w = Math.max(0, finite(country.gdpWeight));
		weight += w;
		annual += annualDepreciation(country, credibility) * w;
	}

	// The euro carries the whole area's inflation, not just its pressure.
	const average = weight > 0 ? annual / weight : FX_CRAWL;
	const rate = Math.max(FX_CRAWL, average);
	const base = finite(euroFx) > 0 ? euroFx : 100;
	return Math.min(FX_MAX, base * (1 + rate / 365 / 100));
}
