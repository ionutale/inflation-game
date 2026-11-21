import { COUNTRIES } from './countries';
import { uniformFrom } from '../rng';

export interface CountryStats {
	startingInflation: number;
	debtToGdp: number;
	reserves: number;
	fiscalRoom: number;
	cbIndependence: number;
	pressFreedom: number;
	corruption: number;
	/** Share of world output, 0..1, summing to ~1 across all countries. */
	gdpWeight: number;
}

type Explicit = Omit<CountryStats, 'gdpWeight'>;

/**
 * The countries a player will look at first, hand-written so the world opens
 * with recognisable facts: Argentina is already burning, Switzerland is not.
 * Values are approximate 2025 figures, rounded to the nearest useful digit.
 */
const EXPLICIT: Record<string, Explicit> = {
	Argentina: { startingInflation: 120, debtToGdp: 90, reserves: 3, fiscalRoom: 0.15, cbIndependence: 0.35, pressFreedom: 0.55, corruption: 0.55 },
	Turkey: { startingInflation: 45, debtToGdp: 30, reserves: 4, fiscalRoom: 0.3, cbIndependence: 0.35, pressFreedom: 0.3, corruption: 0.5 },
	Switzerland: { startingInflation: 0.6, debtToGdp: 40, reserves: 12, fiscalRoom: 0.8, cbIndependence: 0.95, pressFreedom: 0.9, corruption: 0.15 },
	Japan: { startingInflation: 2.7, debtToGdp: 260, reserves: 10, fiscalRoom: 0.5, cbIndependence: 0.8, pressFreedom: 0.85, corruption: 0.2 },
	'United States of America': { startingInflation: 2.9, debtToGdp: 120, reserves: 10, fiscalRoom: 0.6, cbIndependence: 0.7, pressFreedom: 0.75, corruption: 0.25 },
	China: { startingInflation: 0.5, debtToGdp: 80, reserves: 14, fiscalRoom: 0.6, cbIndependence: 0.25, pressFreedom: 0.15, corruption: 0.45 },
	Germany: { startingInflation: 2.2, debtToGdp: 63, reserves: 9, fiscalRoom: 0.8, cbIndependence: 0.95, pressFreedom: 0.85, corruption: 0.15 },
	India: { startingInflation: 5.5, debtToGdp: 82, reserves: 8, fiscalRoom: 0.4, cbIndependence: 0.4, pressFreedom: 0.55, corruption: 0.45 },
	'United Kingdom': { startingInflation: 3.4, debtToGdp: 100, reserves: 8, fiscalRoom: 0.6, cbIndependence: 0.8, pressFreedom: 0.8, corruption: 0.2 },
	France: { startingInflation: 2.1, debtToGdp: 110, reserves: 9, fiscalRoom: 0.6, cbIndependence: 0.85, pressFreedom: 0.8, corruption: 0.2 },
	Brazil: { startingInflation: 4.5, debtToGdp: 87, reserves: 7, fiscalRoom: 0.35, cbIndependence: 0.5, pressFreedom: 0.65, corruption: 0.5 },
	Italy: { startingInflation: 1.8, debtToGdp: 137, reserves: 9, fiscalRoom: 0.5, cbIndependence: 0.8, pressFreedom: 0.75, corruption: 0.3 },
	Canada: { startingInflation: 2.0, debtToGdp: 107, reserves: 10, fiscalRoom: 0.7, cbIndependence: 0.9, pressFreedom: 0.9, corruption: 0.15 },
	Russia: { startingInflation: 8.5, debtToGdp: 21, reserves: 9, fiscalRoom: 0.4, cbIndependence: 0.2, pressFreedom: 0.2, corruption: 0.7 },
	Nigeria: { startingInflation: 25, debtToGdp: 45, reserves: 5, fiscalRoom: 0.3, cbIndependence: 0.4, pressFreedom: 0.5, corruption: 0.65 },
	Egypt: { startingInflation: 28, debtToGdp: 95, reserves: 5, fiscalRoom: 0.25, cbIndependence: 0.3, pressFreedom: 0.35, corruption: 0.65 },
	'South Africa': { startingInflation: 4.5, debtToGdp: 75, reserves: 6, fiscalRoom: 0.4, cbIndependence: 0.6, pressFreedom: 0.7, corruption: 0.55 },
	Mexico: { startingInflation: 4.2, debtToGdp: 55, reserves: 8, fiscalRoom: 0.5, cbIndependence: 0.6, pressFreedom: 0.65, corruption: 0.5 },
	Indonesia: { startingInflation: 2.8, debtToGdp: 40, reserves: 7, fiscalRoom: 0.5, cbIndependence: 0.6, pressFreedom: 0.6, corruption: 0.5 },
	'Saudi Arabia': { startingInflation: 2.3, debtToGdp: 30, reserves: 12, fiscalRoom: 0.6, cbIndependence: 0.4, pressFreedom: 0.3, corruption: 0.35 },
	'South Korea': { startingInflation: 2.0, debtToGdp: 55, reserves: 10, fiscalRoom: 0.7, cbIndependence: 0.8, pressFreedom: 0.8, corruption: 0.2 },
	Australia: { startingInflation: 3.0, debtToGdp: 55, reserves: 10, fiscalRoom: 0.7, cbIndependence: 0.9, pressFreedom: 0.9, corruption: 0.15 },
	Spain: { startingInflation: 2.8, debtToGdp: 105, reserves: 9, fiscalRoom: 0.6, cbIndependence: 0.8, pressFreedom: 0.8, corruption: 0.2 },
	Netherlands: { startingInflation: 3.0, debtToGdp: 50, reserves: 10, fiscalRoom: 0.8, cbIndependence: 0.9, pressFreedom: 0.9, corruption: 0.15 },
	Sweden: { startingInflation: 2.0, debtToGdp: 32, reserves: 10, fiscalRoom: 0.8, cbIndependence: 0.95, pressFreedom: 0.9, corruption: 0.1 },
	Norway: { startingInflation: 3.0, debtToGdp: 40, reserves: 12, fiscalRoom: 0.9, cbIndependence: 0.95, pressFreedom: 0.95, corruption: 0.1 },
	Poland: { startingInflation: 4.5, debtToGdp: 50, reserves: 8, fiscalRoom: 0.6, cbIndependence: 0.7, pressFreedom: 0.7, corruption: 0.25 },
	Ukraine: { startingInflation: 12, debtToGdp: 85, reserves: 5, fiscalRoom: 0.2, cbIndependence: 0.3, pressFreedom: 0.45, corruption: 0.7 },
	Vietnam: { startingInflation: 3.5, debtToGdp: 37, reserves: 6, fiscalRoom: 0.4, cbIndependence: 0.3, pressFreedom: 0.2, corruption: 0.55 },
	Thailand: { startingInflation: 1.5, debtToGdp: 62, reserves: 9, fiscalRoom: 0.5, cbIndependence: 0.6, pressFreedom: 0.55, corruption: 0.45 },
	Philippines: { startingInflation: 4.0, debtToGdp: 60, reserves: 7, fiscalRoom: 0.4, cbIndependence: 0.5, pressFreedom: 0.55, corruption: 0.55 },
	Pakistan: { startingInflation: 20, debtToGdp: 75, reserves: 4, fiscalRoom: 0.2, cbIndependence: 0.3, pressFreedom: 0.4, corruption: 0.7 },
	Bangladesh: { startingInflation: 9, debtToGdp: 40, reserves: 5, fiscalRoom: 0.3, cbIndependence: 0.3, pressFreedom: 0.35, corruption: 0.6 },
	Kenya: { startingInflation: 7, debtToGdp: 70, reserves: 4, fiscalRoom: 0.3, cbIndependence: 0.4, pressFreedom: 0.55, corruption: 0.6 },
	Ghana: { startingInflation: 22, debtToGdp: 85, reserves: 4, fiscalRoom: 0.25, cbIndependence: 0.4, pressFreedom: 0.6, corruption: 0.6 },
	Ethiopia: { startingInflation: 30, debtToGdp: 40, reserves: 3, fiscalRoom: 0.2, cbIndependence: 0.2, pressFreedom: 0.3, corruption: 0.65 },
	Venezuela: { startingInflation: 200, debtToGdp: 150, reserves: 2, fiscalRoom: 0.05, cbIndependence: 0.05, pressFreedom: 0.2, corruption: 0.8 },
	Lebanon: { startingInflation: 45, debtToGdp: 150, reserves: 3, fiscalRoom: 0.1, cbIndependence: 0.15, pressFreedom: 0.3, corruption: 0.75 },
	Chile: { startingInflation: 4.0, debtToGdp: 40, reserves: 7, fiscalRoom: 0.6, cbIndependence: 0.7, pressFreedom: 0.75, corruption: 0.3 },
	Colombia: { startingInflation: 6.5, debtToGdp: 55, reserves: 7, fiscalRoom: 0.4, cbIndependence: 0.55, pressFreedom: 0.65, corruption: 0.5 },
	Peru: { startingInflation: 3.5, debtToGdp: 35, reserves: 9, fiscalRoom: 0.5, cbIndependence: 0.6, pressFreedom: 0.65, corruption: 0.5 },
	Morocco: { startingInflation: 2.5, debtToGdp: 70, reserves: 6, fiscalRoom: 0.4, cbIndependence: 0.45, pressFreedom: 0.55, corruption: 0.5 },
	Iraq: { startingInflation: 5.0, debtToGdp: 45, reserves: 6, fiscalRoom: 0.2, cbIndependence: 0.25, pressFreedom: 0.3, corruption: 0.65 },
	Iran: { startingInflation: 40, debtToGdp: 35, reserves: 5, fiscalRoom: 0.2, cbIndependence: 0.15, pressFreedom: 0.2, corruption: 0.7 }
};

const TIER_BASE_WEIGHT: Record<1 | 2 | 3, number> = { 1: 0.12, 2: 0.012, 3: 0.002 };

function derived(name: string, tier: 1 | 2 | 3, seed: number): Explicit {
	const u = uniformFrom(seed, name);
	const v = uniformFrom(seed, `${name}:b`);
	const w = uniformFrom(seed, `${name}:c`);

	if (tier === 1) {
		return {
			startingInflation: 1.5 + u * 1.5, debtToGdp: 60 + v * 80, reserves: 8 + w * 6,
			fiscalRoom: 0.5 + u * 0.4, cbIndependence: 0.6 + v * 0.3, pressFreedom: 0.6 + w * 0.3,
			corruption: 0.1 + u * 0.3
		};
	}
	if (tier === 2) {
		return {
			startingInflation: 2 + u * 3, debtToGdp: 50 + v * 100, reserves: 5 + w * 5,
			fiscalRoom: 0.25 + u * 0.45, cbIndependence: 0.35 + v * 0.4, pressFreedom: 0.35 + w * 0.5,
			corruption: 0.3 + u * 0.4
		};
	}
	return {
		startingInflation: 2.5 + u * 5, debtToGdp: 40 + v * 80, reserves: 3 + w * 5,
		fiscalRoom: 0.15 + u * 0.35, cbIndependence: 0.2 + v * 0.4, pressFreedom: 0.2 + w * 0.5,
		corruption: 0.4 + u * 0.4
	};
}

function rawWeight(name: string, tier: 1 | 2 | 3, seed: number): number {
	return TIER_BASE_WEIGHT[tier] * (0.7 + uniformFrom(seed, `${name}:gdp`) * 0.6);
}

const weightCache = new Map<number, Map<string, number>>();

/** GDP shares normalised across the whole world, so they sum to one. */
function weightsFor(seed: number): Map<string, number> {
	const cached = weightCache.get(seed);
	if (cached) return cached;

	let total = 0;
	const raw = new Map<string, number>();
	for (const row of COUNTRIES) {
		const weight = rawWeight(row.name, row.tier, seed);
		raw.set(row.name, weight);
		total += weight;
	}
	const normalised = new Map<string, number>();
	for (const [name, weight] of raw) normalised.set(name, weight / total);
	weightCache.set(seed, normalised);
	return normalised;
}

export function statsFor(name: string, tier: 1 | 2 | 3, seed: number): CountryStats {
	const base = EXPLICIT[name] ?? derived(name, tier, seed);
	return { ...base, gdpWeight: weightsFor(seed).get(name) ?? 1 / COUNTRIES.length };
}
