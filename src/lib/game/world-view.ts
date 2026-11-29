import type { WorldState } from './types';

/** The world's headline inflation: published rates, weighted by output. */
export function worldCpi(world: WorldState): number {
	return Object.values(world.countries).reduce(
		(sum, country) => sum + country.perceivedInflation * country.gdpWeight,
		0
	);
}

/** At or above this, the world starts paying attention and credibility drains. */
export const CPI_QUIET = 5;

/** Below this, the world raises rates everywhere. */
export const CREDIBILITY_SAFE = 40;

/** At zero, the Pact can form. */
export const CREDIBILITY_PACT = 0;
