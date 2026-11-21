import { FALLEN_AFTER_DAYS, PRESSURE_RATE, RESERVE_DRAIN } from './balance';
import { pressureTargetRaw } from './pressure';
import type { CountryPhase, CountryState } from './types';

const ORDER: CountryPhase[] = ['calm', 'warming', 'acute', 'run', 'default', 'fallen'];

export function phaseFor(c: CountryState): CountryPhase {
	if (c.currencyPressure >= 1 || c.reserves <= 0) return 'default';
	if (c.currencyPressure >= 0.8) return 'run';
	if (c.currencyPressure >= 0.6 || c.trueInflation >= 20) return 'acute';
	if (c.currencyPressure >= 0.3 || c.trueInflation >= 6) return 'warming';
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
 * Days until the country defaults — the dossier's dread number.
 *
 * A country defaults when its reserves run out, so that is what is measured,
 * with the time for pressure to reach a run as the other candidate. Returns
 * null when neither can happen: a currency that is not draining and pressure
 * that is not rising has no collapse to count down to.
 */
export function collapseEstimate(c: CountryState): number | null {
	if (c.phase === 'default' || c.phase === 'fallen') return null;

	const drain = RESERVE_DRAIN * (Math.max(0, c.currencyPressure - 0.6) / 0.4);
	const fromReserves = drain > 0 ? c.reserves / drain : Number.POSITIVE_INFINITY;

	const target = pressureTargetRaw(c);
	let fromPressure = Number.POSITIVE_INFINITY;
	if (target > c.currencyPressure && target > 1 && c.currencyPressure < 1) {
		fromPressure =
			Math.log((target - 1) / (target - c.currencyPressure)) / Math.log(1 - PRESSURE_RATE);
	}

	const days = Math.min(fromReserves, fromPressure);
	if (!Number.isFinite(days)) return null;
	return Math.max(1, Math.ceil(days));
}
