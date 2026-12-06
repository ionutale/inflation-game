import {
	GAP_MAX,
	GAP_MIN,
	GAP_RETURN,
	NATURAL_UNEMPLOYMENT,
	OKUN,
	REAL_DEMAND,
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
	const surprise = finite(trueInflation) - finite(expectedInflation);
	// Annual percentage points of demand, converted to a daily gap move.
	const demand = -REAL_DEMAND * finite(realRate) + SURPRISE_DEMAND * surprise;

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
