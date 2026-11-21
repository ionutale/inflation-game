import {
	INDEXATION_FEEDBACK,
	PRESSURE_RATE,
	PUSH_TO_INFLATION,
	RESERVE_DRAIN,
	STABILISE,
	UNREST_RATE
} from './balance';
import { pressureTarget } from './pressure';
import type { CountryState, WorldState } from './types';

/** Keeps `Infinity` and `NaN` out of the world. */
function clamp(value: number, min: number, max: number): number {
	if (!Number.isFinite(value)) return min;
	return Math.min(max, Math.max(min, value));
}

/**
 * One day for one country.
 *
 * `gdpShare` is the country's share of world output, which is what makes the
 * same dollar of printed money worth more inflation in a small economy.
 */
export function tickCountry(
	c: CountryState,
	gdpShare: number,
	state: WorldState,
	pushed = 0
): CountryState {
	const share = Math.max(gdpShare, 0.0005);

	const spiral = c.wageIndexation * c.trueInflation * INDEXATION_FEEDBACK;
	const printed = pushed > 0 ? (pushed * PUSH_TO_INFLATION) / (share * 100) : 0;
	const stabiliser = c.cbIndependence * c.perceivedInflation * STABILISE;
	const trueInflation = Math.max(0, c.trueInflation + spiral + printed - stabiliser);

	// Captured statistics offices and pliant press hide the truth; a free press
	// and an independent statistics agency do not.
	const concealment = c.capture * (1 - c.pressFreedom);
	const perceivedInflation = Math.max(0, trueInflation * (1 - concealment));

	const withInflation = { ...c, trueInflation };
	const target = pressureTarget(withInflation);
	const pressure = clamp(
		c.currencyPressure + (target - c.currencyPressure) * PRESSURE_RATE,
		0,
		1
	);

	const reserves = Math.max(0, c.reserves - RESERVE_DRAIN * pressure);
	const unrest = clamp(c.unrest + UNREST_RATE * (trueInflation / 100) * 0.05, 0, 1);

	return {
		...c,
		trueInflation,
		perceivedInflation,
		currencyPressure: pressure,
		reserves,
		unrest,
		// Credibility is the world's, and it is settled in `advance` once per day.
		collapseInDays: c.collapseInDays,
		gdpWeight: c.gdpWeight
	};
}
