import { INCOME_RATE } from './balance';

/** A floor, so the player can always act after a pause. */
const BASE_TRICKLE = 0.5;
import type { Command, CountryId, PushCommand, WorldState } from './types';

/**
 * The treasury grows from countries that are already inflating — you earn by
 * making the problem worse. `INCOME_RATE` converts (inflation × output share)
 * into billions per day.
 */
export function incomePerDay(state: WorldState): number {
	let total = 0;
	for (const country of Object.values(state.countries)) {
		if (country.phase === 'calm' || country.phase === 'fallen') continue;
		if (state.lost[country.id]) continue;
		// Capped: a hyperinflating country is a printing press, not a mint.
		// A shrunken economy pays less, whatever its prices are doing.
		const output = Math.min(1.2, Math.max(0.5, 1 + country.outputGap / 100));
		total += ((Math.min(country.trueInflation, 100) / 100) * country.gdpWeight * output);
	}
	return BASE_TRICKLE + total * INCOME_RATE;
}

/** The single rule for whether a push is legal. */
export function canPush(state: WorldState, country: CountryId, amount: number): boolean {
	const target = state.countries[country];
	if (!target) return false;
	if (target.phase === 'default' || target.phase === 'fallen') return false;
	if (state.lost[country]) return false;
	// No currency of its own: the money has nothing local to inflate.
	if (target.fxRegime === 'dollarized') return false;
	// Money takes time to work through an economy: no dumping a budget in one tap.
	if (state.day < target.pushCooldownUntil) return false;
	if (!Number.isFinite(amount) || amount <= 0) return false;
	return amount <= state.money;
}

/**
 * Charges the treasury and nothing else; the inflation shows up in the next
 * tick, so a refused command can never be half-applied.
 */
export function applyCommand(state: WorldState, command: PushCommand): WorldState {
	if (!canPush(state, command.country, command.amount)) return state;
	return { ...state, money: state.money - command.amount };
}
