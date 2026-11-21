import { FALLEN_AFTER_DAYS, PRESSURE_RATE } from './balance';
import { pressureTarget } from './pressure';
import type { CountryPhase, CountryState } from './types';

const ORDER: CountryPhase[] = ['calm', 'warming', 'acute', 'run', 'default', 'fallen'];

export function phaseFor(c: CountryState): CountryPhase {
	if (c.currencyPressure >= 1 || c.reserves <= 0) return 'default';
	if (c.currencyPressure >= 0.8) return 'run';
	if (c.currencyPressure >= 0.5 || c.trueInflation >= 15) return 'acute';
	if (c.currencyPressure >= 0.25 || c.trueInflation >= 5) return 'warming';
	return 'calm';
}

function rank(phase: CountryPhase): number {
	return ORDER.indexOf(phase);
}

/**
 * Phases only move forward. The world's response (plan 3) is the thing that can
 * push a country back; the spiral itself never does.
 */
export function applyPhases(c: CountryState, daysInPhase: number): CountryState {
	let target = phaseFor(c);
	if (c.phase === 'default' && daysInPhase >= FALLEN_AFTER_DAYS) target = 'fallen';

	const phase = rank(target) > rank(c.phase) ? target : c.phase;
	const days = phase === c.phase ? daysInPhase + 1 : 0;
	return { ...c, phase, daysInPhase: days };
}

/**
 * Days until currency pressure reaches 1 at today's rate, or null when the
 * pressure is not rising. This is the dossier's dread number.
 */
export function collapseEstimate(c: CountryState): number | null {
	if (c.currencyPressure >= 1) return null;

	const rate = (pressureTarget(c) - c.currencyPressure) * PRESSURE_RATE;

	if (!Number.isFinite(rate) || rate <= 0) return null;
	return Math.ceil((1 - c.currencyPressure) / rate);
}
