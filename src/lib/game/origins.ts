import { COUNTRIES } from './content/countries';
import { ORIGINS, type Origin, type OriginId } from './content/origins';
import type { TradeLinks } from './trade';
import type { CountryId, WorldState } from './types';
import { policyFor } from './macro';
import { worldFromContent } from './world';

export { ORIGINS };
export type { Origin, OriginId };

/**
 * The world the player actually begins: the standard world, then an origin
 * story's fingerprints, then the country they chose as the fuse.
 */
export function startWorld(options: {
	seed: number;
	links: TradeLinks;
	openness?: Record<CountryId, number>;
	origin: OriginId;
	country: CountryId;
}): WorldState {
	const origin = ORIGINS.find((o) => o.id === options.origin) ?? ORIGINS[0];
	const world = worldFromContent({
		seed: options.seed,
		links: options.links,
		openness: options.openness
	});

	world.money += origin.modifiers.money ?? 0;
	world.credibility = Math.min(100, world.credibility + (origin.modifiers.credibility ?? 0));

	if (origin.id === 'emerging') {
		for (const country of Object.values(world.countries)) {
			country.cbIndependence = Math.max(0.05, country.cbIndependence - 0.15);
			country.trueInflation *= 1.5;
			country.perceivedInflation = country.trueInflation;
		}
	}
	if (origin.id === 'energy') {
		for (const country of Object.values(world.countries)) country.debtToGdp += 15;
	}

	const chosen = world.countries[options.country];
	if (chosen) {
		chosen.fx = 100;
		chosen.officialFx = 100;
		chosen.depreciation = 0;
		chosen.dollarization = chosen.fxRegime === 'dollarized' ? 1 : 0;
		chosen.trueInflation = Math.max(chosen.trueInflation, 40);
		chosen.perceivedInflation = chosen.trueInflation;
	// Every origin changes what people earn or believe: reseed expectations and
	// the rate so the first dossier is the world the player actually starts in.
	for (const country of Object.values(world.countries)) {
		country.expectedInflation = country.perceivedInflation;
		country.policyRate = policyFor(country.expectedInflation, country.cbIndependence);
	}

		chosen.phase = 'acute';
	}

	// Unemployment follows whatever inflation the origin actually left behind.
	for (const country of Object.values(world.countries)) {
		country.unemployment = Math.min(25, Math.max(5, 5 + country.perceivedInflation / 50));
	}

	return world;
}

/** 3 is Switzerland, 1 is Argentina: the stars measure how hard it is to rot. */
export function difficultyOf(world: WorldState, country: CountryId): 1 | 2 | 3 {
	const target = world.countries[country];
	if (!target) return 2;
	let stars = 1;
	if (target.cbIndependence > 0.6) stars++;
	if (target.trueInflation < 10) stars++;
	return stars as 1 | 2 | 3;
}

export const START_COUNTRIES: CountryId[] = [
	'Argentina', 'Turkey', 'Brazil', 'Nigeria', 'United States of America', 'Germany', 'Japan', 'Switzerland'
].filter((id) => COUNTRIES.some((c) => c.name === id));
