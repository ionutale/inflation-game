import {
	DEBT_SHOCK,
	DEMONSTRATION_SPREAD,
	DEVALUATION_SPREAD,
	TRADE_SPREAD
} from './balance';
import type { Modifiers } from './evolutions';
import type { TradeLinks } from './trade';
import type { CountryId, WorldState } from './types';
import { clamp01 } from './pressure';

interface Imports {
	inflation: number;
	pressure: number;
	indexation: number;
}

/**
 * One day of contagion, across four channels:
 *
 * 1. **Trade** — imported energy and commodity prices.
 * 2. **Devaluation** — a neighbour in a currency run drags you with it.
 * 3. **Debt** — a default burns its creditors, once.
 * 4. **Demonstration** — wage claims copy across borders.
 *
 * Every input is read from `state` before anything is written, so the result
 * does not depend on the order countries are visited in.
 */
export function spreadOnce(
	state: WorldState,
	links: TradeLinks,
	defaultedThisTick: CountryId[],
	mods: Modifiers = { capture: 0, push: 0, spread: 0, indexation: 0, conceal: 0, shield: 0 }
): WorldState {
	const ids = Object.keys(state.countries).sort();
	const incoming = new Map<CountryId, Imports>();

	for (const id of ids) {
		const from = state.countries[id];
		const totals: Imports = { inflation: 0, pressure: 0, indexation: 0 };

		for (const edge of links[id] ?? []) {
			const other = state.countries[edge.to];
			if (!other || other.id === id || state.lost[edge.to]) continue;
			// Capital controls halve both directions of the link.
			const open = from.controls || other.controls ? 0.5 : 1;

			// Imported inflation saturates: a neighbour at 40,000% does not put 40,000%
			// on your shelves, it puts its import bill on them.
			totals.inflation += edge.weight * open * Math.min(other.trueInflation, 100) * TRADE_SPREAD * (1 + mods.spread);
			if (other.currencyPressure > 0.5) {
				// A run only pulls in a neighbour that is already fragile: capital
				// flees to safety, and a well-run currency is the safe place.
				const vulnerability = clamp01((from.currencyPressure - 0.25) / 0.35);
				totals.pressure +=
					edge.weight * open * (other.currencyPressure - 0.5) * DEVALUATION_SPREAD * vulnerability;
			}
			if (other.wageIndexation > from.wageIndexation) {
				totals.indexation += edge.weight * DEMONSTRATION_SPREAD;
			}
		}

		incoming.set(id, totals);
	}

	// A default is an event, not a state: it shocks creditors on the day it
	// happens and never again.
	for (const failed of defaultedThisTick) {
		for (const edge of links[failed] ?? []) {
			const victim = incoming.get(edge.to);
			if (victim) victim.pressure += edge.weight * DEBT_SHOCK;
		}
	}

	const countries: WorldState['countries'] = {};
	for (const id of ids) {
		const country = state.countries[id];
		if (state.lost[id]) {
			countries[id] = country;
			continue;
		}
		const delta = incoming.get(id)!;
		countries[id] = {
			...country,
			trueInflation: Math.max(0, country.trueInflation + delta.inflation),
			currencyPressure: clamp01(country.currencyPressure + delta.pressure),
			// Recomputed from neighbours daily — unless there is no safe haven left,
			// in which case every currency stays a flight risk.
			externalPressure: state.lastAnchor ? 1 : Math.min(1, delta.pressure),
			wageIndexation: Math.min(0.95, country.wageIndexation + delta.indexation)
		};
	}

	return { ...state, countries };
}
