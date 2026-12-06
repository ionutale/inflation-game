import {
	CALM_ANCHOR,
	CALM_COOLING,
	DOLLAR_DECAY,
	DOLLAR_RISE,
	DOLLAR_SHRINK,
	EURO_PRESSURE_UNREST,
	FX_PASS_THROUGH,
	FX_PREMIUM_UNREST,
	INDEXATION_DECAY,
	INDEXATION_FEEDBACK,
	INDEXATION_GROWTH,
	NATURAL_UNEMPLOYMENT,
	PASS_THROUGH_CAP,
	SLACK,
	PRICE_DRIFT,
	PRESSURE_RATE,
	PUSH_TO_INFLATION,
	RESERVE_DRAIN,
	PUSH_FLOW,
	STABILISE,
	UNREST_JOBS,
	UNREST_RATE
} from './balance';
import { premiumOf, stepCurrency } from './fx';
import { realStabiliserFactor, stepMacro } from './macro';
import { stepReal } from './real';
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

	// The currency moves first: it is the channel through which the world's
	// judgement about this economy reaches its shops.
	const stepped = stepCurrency(c, state.credibility, state.euroFx);
	// Beliefs, the policy rate and the debt move before prices do.
	const macro = stepMacro(stepped, state.credibility);
	const anticipated = macro.expectedInflation;
	const openness = clamp(state.openness[c.id] ?? 0.5, 0, 1);
	const marketPp = Math.min(
		PASS_THROUGH_CAP,
		(FX_PASS_THROUGH * openness * stepped.depreciation) / 365
	);
	const officialMove =
		c.officialFx > 0 ? Math.max(0, (stepped.officialFx / c.officialFx - 1) * 365 * 100) : 0;
	const officialPp = Math.min(
		PASS_THROUGH_CAP,
		(FX_PASS_THROUGH * openness * officialMove) / 365
	);
	// A peg breaking is a one-off: the whole devaluation reaches prices today,
	// not the single-day slice a per-day cap would allow.
	const shockPp = Math.max(0, stepped.devaluation) * FX_PASS_THROUGH * openness;

	// Nothing fails on its own. While nobody is printing into this economy the
	// central bank wins: prices converge back to target and the spiral unwinds.
	// Only the player's money, or its lingering effect, can outrun that.
	const active = state.day < stepped.pushedUntil || pushed > 0 || stepped.pushBacklog > 0.01;

	// Wages chase what people expect, not what is happening; that is why a
	// believable lie can hold the spiral down for a while. Slack weakens them.
	const excessJobs = clamp((stepped.unemployment - NATURAL_UNEMPLOYMENT) / 15, 0, 1);
	const slack = 1 - SLACK * excessJobs;
	const spiral =
		stepped.wageIndexation * (1 + mods.indexation) * anticipated * INDEXATION_FEEDBACK * slack;
	const arriving = Math.min(stepped.pushBacklog, PUSH_FLOW * (1 + mods.push));
	const pushBacklog = Math.max(0, stepped.pushBacklog - arriving);
	// Both forces are proportional to the inflation rate, so the country's fate is
	// decided by which coefficient is larger: a credible central bank (high
	// `cbIndependence`) always outruns indexation, and a captured one never does.
	const realRate = macro.policyRate - anticipated;
	const realFactor = realStabiliserFactor(realRate);
	const stabiliser =
		stepped.cbIndependence * stepped.perceivedInflation * STABILISE * realFactor;

	// A dollarised economy cannot be taxed by inflation: the same push moves
	// prices less because fewer people hold the local money.
	const taxBase = 1 - DOLLAR_SHRINK * clamp(stepped.dollarization, 0, 1);

	const trueInflation = !active
		? Math.max(
				0,
				CALM_ANCHOR +
					(stepped.trueInflation - CALM_ANCHOR) * (1 - CALM_COOLING) +
					marketPp +
					shockPp
			)
		: Math.max(
				0,
				stepped.trueInflation +
					spiral +
					arriving * taxBase -
					stabiliser +
					PRICE_DRIFT +
					marketPp +
					shockPp
			);

	// Captured statistics offices and pliant press hide the truth; a free press
	// and an independent statistics agency do not.
	const concealed = Math.min(
		1,
		stepped.capture * (1 - stepped.pressFreedom) * (1 + mods.capture) + mods.conceal
	);
	// Deniability freezes the published number outright for its thirty days.
	const frozen = state.day < state.deniabilityUntil;
	// Under a peg or controls the published basket uses the official rate, so the
	// import bill the public is told about is smaller than the one at the port.
	const publishedTruth = trueInflation - marketPp - shockPp + officialPp + shockPp;
	const perceivedInflation = frozen
		? stepped.perceivedInflation
		: Math.max(0, publishedTruth * (1 - concealed));

	const withInflation = { ...macro, trueInflation };
	const target = pressureTarget(withInflation);
	const pressure = clamp(
		stepped.currencyPressure + (target - stepped.currencyPressure) * PRESSURE_RATE,
		0,
		1
	);

	// Reserves only run down in a currency run. Double-digit inflation on its own
	// can persist for years without a default — that is why the map can burn and
	// still be solvent.
	const drain = Math.max(0, pressure - 0.6) / 0.4;
	const reserves = Math.max(0, stepped.reserves - RESERVE_DRAIN * drain);

	const premium = premiumOf(stepped);
	// Passive cooling is a normalisation, not a policy-driven boom: demand only
	// answers to the real rate while the player's money is still in the economy.
	const jobs = stepReal(stepped, active ? realRate : 0, trueInflation, anticipated);
	const jobless = clamp((jobs.unemployment - NATURAL_UNEMPLOYMENT) / 10, 0, 1);
	const unrest = clamp(
		stepped.unrest +
			UNREST_RATE * (trueInflation / 100) * 0.05 +
			premium * FX_PREMIUM_UNREST +
			UNREST_JOBS * jobless +
			(stepped.fxRegime === 'euro' ? pressure * EURO_PRESSURE_UNREST : 0),
		0,
		1
	);

	// A country in the streets cannot keep its institutions bought: unrest eats
	// the concealment the player paid for.
	const capture = unrest > 0.7 ? Math.max(0, stepped.capture - 0.002) : stepped.capture;

	// Indexation is earned: years of double-digit inflation write it into
	// contracts, and it only unwinds slowly once prices are under control.
	const wageIndexation = clamp(
		stepped.wageIndexation +
			(active && anticipated > 20 ? INDEXATION_GROWTH * (anticipated / 100) : 0) -
			(anticipated < 20 || !active ? INDEXATION_DECAY : 0),
		0,
		0.95
	);

	// Dollarisation follows the annualised loss of the currency, the gap between
	// the two rates, and the inflation people actually experience.
	const dollarTarget = clamp(
		(stepped.depreciation / 100) * 0.15 + premium * 0.5 + (trueInflation / 100) * 0.3,
		0,
		1
	);
	const current = clamp(stepped.dollarization, 0, 1);
	const dollarization =
		dollarTarget > current
			? Math.min(dollarTarget, current + DOLLAR_RISE)
			: Math.max(dollarTarget, current - DOLLAR_DECAY);

	return {
		...macro,
		trueInflation,
		perceivedInflation,
		currencyPressure: pressure,
		reserves,
		unrest,
		capture,
		pushBacklog,
		wageIndexation,
		dollarization,
		outputGap: jobs.outputGap,
		unemployment: jobs.unemployment,
		devaluation: 0,
		// Credibility is the world's, and it is settled in `advance` once per day.
		collapseInDays: c.collapseInDays,
		gdpWeight: c.gdpWeight
	};
}
