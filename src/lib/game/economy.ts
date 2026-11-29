import {
	CALM_ANCHOR,
	CALM_COOLING,
	INDEXATION_DECAY,
	INDEXATION_FEEDBACK,
	INDEXATION_GROWTH,
	PRICE_DRIFT,
	PRESSURE_RATE,
	PUSH_TO_INFLATION,
	RESERVE_DRAIN,
	PUSH_FLOW,
	STABILISE,
	UNREST_RATE
} from './balance';
import { pressureTarget } from './pressure';
import type { Modifiers } from './evolutions';
import type { CountryState, WorldState } from './types';

const NO_MODS: Modifiers = { capture: 0, push: 0, spread: 0, indexation: 0, conceal: 0, shield: 0 };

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
	pushed = 0,
	mods: Modifiers = NO_MODS
): CountryState {
	const share = Math.max(gdpShare, 0.0005);

	// Nothing fails on its own. While nobody is printing into this economy the
	// central bank wins: prices converge back to target and the spiral unwinds.
	// Only the player's money, or its lingering effect, can outrun that.
	// Money still arriving from an earlier push keeps the spiral alive on its own.
	const active = state.day < c.pushedUntil || pushed > 0 || c.pushBacklog > 0.01;

	const spiral = c.wageIndexation * (1 + mods.indexation) * c.trueInflation * INDEXATION_FEEDBACK;
	const arriving = Math.min(c.pushBacklog, PUSH_FLOW * (1 + mods.push));
	const pushBacklog = Math.max(0, c.pushBacklog - arriving);
	// Both forces are proportional to the inflation rate, so the country's fate is
	// decided by which coefficient is larger: a credible central bank (high
	// `cbIndependence`) always outruns indexation, and a captured one never does.
	const stabiliser = c.cbIndependence * c.perceivedInflation * STABILISE;

	const trueInflation = !active
		? Math.max(0, CALM_ANCHOR + (c.trueInflation - CALM_ANCHOR) * (1 - CALM_COOLING))
		: Math.max(0, c.trueInflation + spiral + arriving * (pushed > 0 || arriving > 0 ? 1 : 0) - stabiliser + PRICE_DRIFT);

	// Captured statistics offices and pliant press hide the truth; a free press
	// and an independent statistics agency do not.
	// Concealment is an allocation, not a switch: the institutions branch makes
	// each captured office work harder, and does nothing where you captured
	// nothing. Narrative traits are the only global cloak, because a story is.
	const concealed = Math.min(
		1,
		c.capture * (1 - c.pressFreedom) * (1 + mods.capture) + mods.conceal
	);
	// Deniability freezes the published number outright for its thirty days.
	const frozen = state.day < state.deniabilityUntil;
	const perceivedInflation = frozen
		? c.perceivedInflation
		: Math.max(0, trueInflation * (1 - concealed));

	const withInflation = { ...c, trueInflation };
	const target = pressureTarget(withInflation);
	const pressure = clamp(
		c.currencyPressure + (target - c.currencyPressure) * PRESSURE_RATE,
		0,
		1
	);

	// Reserves only run down in a currency run. Double-digit inflation on its own
	// can persist for years without a default — that is why the map can burn and
	// still be solvent.
	const drain = Math.max(0, pressure - 0.6) / 0.4;
	const reserves = Math.max(0, c.reserves - RESERVE_DRAIN * drain);
	const unrest = clamp(c.unrest + UNREST_RATE * (trueInflation / 100) * 0.05, 0, 1);

	// A country in the streets cannot keep its institutions bought: unrest eats
	// the concealment the player paid for.
	const capture =
		unrest > 0.7 ? Math.max(0, c.capture - 0.002) : c.capture;

	// Indexation is earned: years of double-digit inflation write it into
	// contracts, and it only unwinds slowly once prices are under control.
	// Indexation is written into contracts only while someone is still printing.
	// Without the player's money the spiral loses its engine and prices settle,
	// which is what stops a passive run from destroying the world by itself.
	const wageIndexation = clamp(
		c.wageIndexation +
			(active && trueInflation > 20 ? INDEXATION_GROWTH * (trueInflation / 100) : 0) -
			(trueInflation < 20 || !active ? INDEXATION_DECAY : 0),
		0,
		0.95
	);

	return {
		...c,
		trueInflation,
		perceivedInflation,
		currencyPressure: pressure,
		reserves,
		unrest,
		capture,
		pushBacklog,
		wageIndexation,
		// Credibility is the world's, and it is settled in `advance` once per day.
		collapseInDays: c.collapseInDays,
		gdpWeight: c.gdpWeight
	};
}
