import {
	GAP_MAX,
	GAP_MIN,
	GAP_RETURN,
	NATURAL_UNEMPLOYMENT,
	OKUN,
	REAL_CAP_GAP,
	REAL_DEMAND,
	SUPPLY_SHOCK,
	SURPRISE_CAP,
	SURPRISE_DEMAND,
	U_MAX,
	U_SPEED
} from './balance';
import type { CountryState } from './types';

/**
 * The real economy: how much is produced, and how many people have jobs.
 *
 * Demand responds to the real interest rate and to inflation surprises; output
 * drifts back to potential; unemployment follows the gap through Okun. A
 * surprise disinflation is a recession, which is the cost the player pays for
 * breaking inflation.
 */

function finite(value: number): number {
	return Number.isFinite(value) ? value : 0;
}

function clamp(value: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, value));
}

export function stepReal(
	country: CountryState,
	realRate: number,
	trueInflation: number,
	expectedInflation: number
): CountryState {
	const gapBefore = clamp(finite(country.outputGap), GAP_MIN, GAP_MAX);
	// A level gap that persisted would be a permanent boom; cap it. Real rates
	// beyond ±10% stop adding demand. High inflation is a supply shock, not a
	// stimulus: prices stop coordinating production.
	const surprise = clamp(
		finite(trueInflation) - finite(expectedInflation),
		-SURPRISE_CAP,
		SURPRISE_CAP
	);
	const real = clamp(finite(realRate), -REAL_CAP_GAP, REAL_CAP_GAP);
	const supply = SUPPLY_SHOCK * Math.max(0, finite(trueInflation) - 20);
	const demand = -REAL_DEMAND * real + SURPRISE_DEMAND * surprise - supply;

	const gap = clamp(
		gapBefore + demand / 365 - GAP_RETURN * gapBefore,
		GAP_MIN,
		GAP_MAX
	);

	const target = clamp(NATURAL_UNEMPLOYMENT - OKUN * gap, 0, U_MAX);
	const unemployment = clamp(
		finite(country.unemployment) + (target - finite(country.unemployment)) * U_SPEED,
		0,
		U_MAX
	);

	return { ...country, outputGap: gap, unemployment };
}
