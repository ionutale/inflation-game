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
export function pressureTargetRaw(c: CountryState): number {
	const own =
		c.trueInflation * PRESSURE_TARGET_INFLATION +
		Math.max(0, c.debtToGdp - 60) * PRESSURE_TARGET_DEBT;
	// Neighbours in a run are a standing reason to flee your currency, not a
	// one-day shock: imported pressure raises the target, so it can compound.
	return own + c.externalPressure;
}

export function pressureTarget(c: CountryState): number {
	return clamp01(pressureTargetRaw(c));
}
