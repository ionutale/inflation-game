import type { WorldState } from './types';

/** The world's headline inflation: published rates, weighted by output. */
export function worldCpi(world: WorldState): number {
	return Object.values(world.countries).reduce(
		(sum, country) => sum + country.perceivedInflation * country.gdpWeight,
		0
	);
}

/**
 * The currency that has lost the most since day 1. Currencies that have been
 * abandoned are already listed as gone; this is the worst still in the race.
 */
export function worstCurrency(world: WorldState): { id: string; change: number } | null {
	let worst: { id: string; change: number } | null = null;
	for (const country of Object.values(world.countries)) {
		if (world.lost[country.id]) continue;
		const change = Math.max(0, 1 - 100 / Math.max(1, country.fx));
		if (!worst || change > worst.change) worst = { id: country.id, change };
	}
	return worst && worst.change > 0.01 ? worst : null;
}

/** At or above this, the world starts paying attention and credibility drains. */
export const CPI_QUIET = 5;

/** Below this, the world raises rates everywhere. */
export const CREDIBILITY_SAFE = 40;

/** At zero, the Pact can form. */
export const CREDIBILITY_PACT = 0;
