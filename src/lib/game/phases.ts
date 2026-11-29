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


export interface PhaseProgress {
	/** Index on the ladder, 0 to 5. */
	rung: number;
	/** How far through the current phase, 0..1. */
	fraction: number;
	/** Overall position on the bar, 0..1. */
	overall: number;
}

const RUNGS: CountryPhase[] = ['calm', 'warming', 'acute', 'run', 'default', 'fallen'];

/**
 * Continuous progress along the ladder, using the same thresholds `phaseFor`
 * uses, so the bar moves smoothly between steps instead of jumping.
 */
export function phaseProgress(c: CountryState): PhaseProgress {
	const rung = Math.max(0, RUNGS.indexOf(c.phase));
	const share = (value: number, from: number, to: number) =>
		Math.max(0, Math.min(1, (value - from) / (to - from)));

	let fraction = 0;
	switch (c.phase) {
		case 'calm':
			fraction = Math.max(share(c.trueInflation, 0, 6), share(c.currencyPressure, 0, 0.3));
			break;
		case 'warming':
			fraction = Math.max(share(c.trueInflation, 6, 20), share(c.currencyPressure, 0.3, 0.6));
			break;
		case 'acute':
			fraction = Math.max(share(c.trueInflation, 20, 200), share(c.currencyPressure, 0.6, 1));
			break;
		case 'run':
			// A run ends in default: the less reserve left, the closer it is.
			fraction = 1 - Math.min(1, c.reserves / 6);
			break;
		case 'default':
			fraction = share(c.daysInPhase, 0, 120);
			break;
		default:
			fraction = 1;
	}

	return { rung, fraction, overall: Math.min(1, (rung + fraction) / (RUNGS.length - 1)) };
}
