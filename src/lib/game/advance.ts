import { CREDIBILITY_DECAY, CREDIBILITY_REGEN } from './balance';
import { tickCountry } from './economy';
import { applyPhases, collapseEstimate } from './phases';
import type { Command, CountryId, WorldState } from './types';
import type { TradeLinks } from './trade';

/** Stable order for command application: day, then country, then amount. */
function sortCommands(commands: Command[]): Command[] {
	return [...commands].sort(
		(a, b) => a.day - b.day || a.country.localeCompare(b.country) || a.amount - b.amount
	);
}

function isAlive(state: WorldState, country: CountryId): boolean {
	const c = state.countries[country];
	return Boolean(c) && c.phase !== 'default' && c.phase !== 'fallen';
}

/**
 * Advances the world by whole days. Pure: the input state is never mutated.
 *
 * Pipeline per day: commands → economy → (spread, phases, credibility). Each
 * later step reads what the earlier ones produced, and the order is part of the
 * determinism contract.
 */
export function advance(state: WorldState, days: number, commands: Command[] = []): WorldState {
	const current: WorldState = structuredClone(state);
	const ordered = sortCommands(commands);

	for (let stepped = 0; stepped < days; stepped++) {
		const today = ordered.filter((command) => command.day === current.day);
		const pushes = new Map<CountryId, number>();

		for (const command of today) {
			if (command.kind !== 'push') continue;
			if (!isAlive(current, command.country)) continue;
			if (command.amount <= 0 || command.amount > current.money) continue;
			current.money -= command.amount;
			pushes.set(command.country, (pushes.get(command.country) ?? 0) + command.amount);
		}

		const next: WorldState['countries'] = {};
		for (const id of Object.keys(current.countries).sort()) {
			const country = current.countries[id];
			const ticked = tickCountry(country, country.gdpWeight, current, pushes.get(id) ?? 0);
			const phased = applyPhases(ticked, country.daysInPhase);
			next[id] = { ...phased, collapseInDays: collapseEstimate(phased) };
		}
		current.countries = next;

		// Credibility follows the published numbers, which is what the world sees.
		let weighted = 0;
		for (const country of Object.values(current.countries)) {
			weighted += country.perceivedInflation * country.gdpWeight;
		}
		if (weighted > 5) current.credibility -= CREDIBILITY_DECAY * (weighted / 10);
		else current.credibility = Math.min(100, current.credibility + CREDIBILITY_REGEN);
		current.credibility = Math.max(0, Math.min(100, current.credibility));

		current.day += 1;
	}

	return current;
}

export type { TradeLinks };
