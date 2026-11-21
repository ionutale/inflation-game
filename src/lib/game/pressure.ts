import { PRESSURE_TARGET_DEBT, PRESSURE_TARGET_INFLATION } from './balance';
import type { CountryState } from './types';

export function clamp01(value: number): number {
	if (!Number.isFinite(value)) return 0;
	return Math.min(1, Math.max(0, value));
}

/**
 * Where pressure is heading at today's inflation and debt. Pressure converges
 * toward this rather than accumulating, so a 100%-inflation country sits halfway
 * to a run for months instead of defaulting within the week.
 */
export function pressureTarget(c: CountryState): number {
	return clamp01(
		c.trueInflation * PRESSURE_TARGET_INFLATION +
			Math.max(0, c.debtToGdp - 60) * PRESSURE_TARGET_DEBT
	);
}
