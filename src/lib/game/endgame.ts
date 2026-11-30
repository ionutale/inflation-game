import type { CountryId, CountryPhase, WorldState } from './types';

/** The twelve economies whose collapse decides whether the Pact can form. */
export const TIER_ONE: CountryId[] = [
	'United States of America', 'China', 'Germany', 'Japan', 'India', 'United Kingdom',
	'France', 'Brazil', 'Italy', 'Canada', 'Switzerland', 'Turkey'
];

/** The currencies the world runs to when it is frightened. */
export const RESERVE_ISSUERS: CountryId[] = [
	'United States of America', 'China', 'Japan', 'United Kingdom', 'Switzerland', 'Germany'
];

const CRISIS = new Set<CountryPhase>(['run', 'default', 'fallen']);

/** Days of complete inaction before the world stops expecting anything of you. */
export const STAGNANT_AFTER_DAYS = 400;

/** A country still on its feet, whatever its currency is doing. */
function inCrisis(state: WorldState, id: CountryId): boolean {
	const country = state.countries[id];
	return !country || CRISIS.has(country.phase);
}

/**
 * For the Last Anchor only: an abandoned currency is a failed haven, whatever
 * its phase says. The Pact must keep counting governments, or the lose ending
 * would disappear precisely when the player is winning.
 */
function hasFallen(state: WorldState, id: CountryId): boolean {
	return inCrisis(state, id) || state.lost[id] === true;
}

/**
 * Win, lose, and the last anchor, updated once per day after the world has
 * responded.
 */
export function updateEndgame(state: WorldState): WorldState {
	if (state.outcome) return state;
	// Mutates in place for the same reason as `respondOnce`: `advance` owns the copy.
	const next = state;

	// The Last Anchor: with no safe haven left, there is nowhere to run to, and
	// every solvent currency becomes a flight risk at once.
	if (RESERVE_ISSUERS.every((id) => hasFallen(next, id))) {
		// Sticky: once there is no safe haven, every currency is a flight risk
		// until it dies. Without the flag, the next day's spread would reset it.
		next.lastAnchor = true;
		for (const country of Object.values(next.countries)) {
			if (country.phase === 'default' || country.phase === 'fallen') continue;
			country.externalPressure = Math.max(country.externalPressure, 1);
		}
	}

	// A player who never acts has not lost — the world simply gets used to them.
	// This is deliberately checked before the Pact, so passivity cannot be
	// mistaken for either a win or a defeat.
	if (next.lastActionDay === 0 && next.day >= STAGNANT_AFTER_DAYS) {
		next.outcome = 'stagnant';
		return next;
	}

	// The Pact: a hard-money regime signed by the countries that still can.
	const stable = TIER_ONE.filter((id) => !inCrisis(next, id)).length;
	if (next.credibility <= 0 && stable >= 6) {
		next.pactDays = (next.pactDays ?? 31) - 1;
		if (next.pactDays <= 0) {
			next.outcome = 'lose';
			return next;
		}
	} else {
		next.pactDays = null;
	}

	// A dollarized country has no currency left to inflate, which is a bankruptcy
	// like any other: the win is the whole world's money failing, not the player's
	// score. Lost countries therefore count toward the win and deny their output.
	const solvent = Object.values(next.countries).filter(
		(country) => country.phase !== 'default' && country.phase !== 'fallen'
	);
	const alive = solvent.some((country) => !next.lost[country.id]);
	if (!alive) next.outcome = 'win';

	return next;
}
