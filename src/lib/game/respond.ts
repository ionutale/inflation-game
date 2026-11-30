import {
	CREDIBILITY_SHOCK_BELOW,
	FX_LOSS_DOLLARIZATION,
	FX_LOSS_INFLATION,
	FX_LOSS_PREMIUM,
	FX_LOSS_RATE,
	IMF_COOLDOWN
} from './balance';
import { premiumOf } from './fx';
import type { CountryId, WorldEvent, WorldState } from './types';

export interface ResponseResult {
	state: WorldState;
	events: WorldEvent[];
}

/**
 * The world fighting back, once per day, in a fixed order:
 * rate shock → IMF → capital controls → dollarization.
 */
/**
 * Mutates the world in place: `advance` already owns a working copy, and cloning
 * 176 countries again every day was most of the tick's cost.
 */
export function respondOnce(state: WorldState, defaultedThisTick: string[] = []): ResponseResult {
	const next = state;
	const events: WorldEvent[] = [];

	// 1. Rate shocks: a frightened world tightens, which slows every spiral.
	if (next.credibility < CREDIBILITY_SHOCK_BELOW) {
		const severity = (CREDIBILITY_SHOCK_BELOW - next.credibility) / CREDIBILITY_SHOCK_BELOW;
		for (const [id, country] of Object.entries(next.countries)) {
			// A currency that no longer exists cannot be tightened.
			if (country.phase === 'fallen' || next.lost[id]) continue;
			country.trueInflation *= 1 - 0.01 * severity;
			country.unrest = Math.min(1, country.unrest + 0.002 * severity);
		}
	}

	for (const id of Object.keys(next.countries).sort()) {
		const country = next.countries[id];
		if (next.lost[id] || defaultedThisTick.includes(id)) continue;

		// 2. IMF programs: acute countries with a captured statistics office get
		//    rescued, which restores some independence and breaks the concealment.
		// The IMF acts on a country it can see: hyperinflation plus a captured
		// statistics office. It breaks part of the capture, never all of it.
		if (
			country.phase === 'acute' &&
			country.capture > 0.3 &&
			country.perceivedInflation > 25 &&
			next.day >= country.imfUntil
		) {
			country.capture = Math.max(0, country.capture - 0.25);
			country.cbIndependence = Math.min(1, country.cbIndependence + 0.15);
			country.imfUntil = next.day + IMF_COOLDOWN;
			events.push({ day: next.day, kind: 'phase', country: id, note: 'IMF program' });
		}

		// 3. Capital controls: a currency in flight is walled off, halving its
		//    trade links and its ability to infect anyone.
		if (country.phase === 'run' && !country.controls) {
			country.controls = true;
			events.push({ day: next.day, kind: 'phase', country: id, note: 'capital controls' });
		}

		// 4. Dollarization: a country that has stopped believing in its own money
		//    leaves the board for good. The test reads the truth and the street's
		//    rate, not the published number: concealment must not save a currency.
		const premium = premiumOf(country);
		if (
			country.fxRegime !== 'dollarized' &&
			country.dollarization >= FX_LOSS_DOLLARIZATION &&
			(country.trueInflation > FX_LOSS_INFLATION ||
				premium > FX_LOSS_PREMIUM ||
				country.fx >= FX_LOSS_RATE)
		) {
			next.lost[id] = true;
			events.push({ day: next.day, kind: 'fall', country: id, note: 'dollarized' });
		}
	}

	return { state: next, events };
}

export type { CountryId };
