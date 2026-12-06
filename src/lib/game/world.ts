import { COUNTRIES, type CountryRow } from './content/countries';
import { policyFor } from './macro';
import { regimeOf } from './content/fx';
import { statsFor, type CountryStats } from './content/stats';
import type { CountryId, CountryPhase, CountryState, WorldState } from './types';
import { phaseFor } from './phases';
import type { TradeLinks } from './trade';

const STARTING_MONEY = 5;
const STARTING_CREDIBILITY = 92;

function pressureFor(stats: CountryStats): number {
	const fromInflation = stats.startingInflation * 0.004;
	const fromDebt = (Math.max(0, stats.debtToGdp - 60) / 100) * 0.05;
	// Capped below the run threshold: no country opens in a crisis, so nothing
	// can cascade before the player touches it.
	return Math.min(0.7, fromInflation + fromDebt);
}

export function createWorld(options: {
	seed: number;
	countries: readonly CountryRow[];
	links: TradeLinks;
	openness?: Record<CountryId, number>;
	stats: (name: string) => CountryStats;
}): WorldState {
	const { seed, countries, stats, openness = {} } = options;

	const states: Record<CountryId, CountryState> = {};
	for (const row of countries) {
		const s = stats(row.name);
		states[row.name] = {
			id: row.name,
			phase: 'calm' as CountryPhase,
			trueInflation: s.startingInflation,
			perceivedInflation: s.startingInflation,
			wageIndexation: Math.min(0.6, 0.12 + Math.min(s.startingInflation, 20) / 500),
			capture: 0,
			currencyPressure: pressureFor(s),
			reserves: s.reserves,
			debtToGdp: s.debtToGdp,
			fiscalRoom: s.fiscalRoom,
			cbIndependence: s.cbIndependence,
			pressFreedom: s.pressFreedom,
			corruption: s.corruption,
			unrest: Math.min(0.9, s.startingInflation / 300),
			collapseInDays: null,
			gdpWeight: s.gdpWeight,
			controls: false,
			imfUntil: 0,
			pushedUntil: 0,
			pushBacklog: 0,
			pushCooldownUntil: 0,
			daysInPhase: 0,
			externalPressure: 0,
			fx: 100,
			officialFx: 100,
			depreciation: 0,
			devaluation: 0,
			expectedInflation: s.startingInflation,
			policyRate: policyFor(s.startingInflation, s.cbIndependence),
			outputGap: 0,
			unemployment: Math.min(25, Math.max(5, 5 + s.startingInflation / 50)),
			fxRegime: regimeOf(row.name),
			dollarization: regimeOf(row.name) === 'dollarized' ? 1 : 0
		};
	}

	for (const state of Object.values(states)) state.phase = phaseFor(state);

	return {
		seed,
		day: 0,
		insight: 0,
		lost: {},
		evolutions: [],
		claimed: [],
		stats: { pushes: 0, captures: 0, abilities: 0 },
		pactDays: null,
		outcome: null,
		deniabilityUntil: 0,
		lastActionDay: 0,
		money: STARTING_MONEY,
		credibility: STARTING_CREDIBILITY,
		euroFx: 100,
		lastAnchor: false,
		openness,
		countries: states,
		events: [],
		rng: { s: seed }
	};
}

/** A world with no trade links — logic tests that do not care about geography. */
export function createEmptyWorld(seed = 1): WorldState {
	return createWorld({
		seed,
		countries: COUNTRIES,
		links: {},
		stats: (name) => {
			const row = COUNTRIES.find((c) => c.name === name);
			return statsFor(name, row?.tier ?? 3, seed);
		}
	});
}

/** The world the game actually plays: 176 rows, proximity links, derived stats. */
export function worldFromContent(options: {
	seed: number;
	links: TradeLinks;
	openness?: Record<CountryId, number>;
}): WorldState {
	const { seed } = options;
	return createWorld({
		seed,
		countries: COUNTRIES,
		links: options.links,
		openness: options.openness,
		stats: (name) => {
			const row = COUNTRIES.find((c) => c.name === name);
			return statsFor(name, row?.tier ?? 3, seed);
		}
	});
}
