import { applyAbility } from './abilities';
import {
	CREDIBILITY_DECAY,
	CREDIBILITY_REGEN,
	IMF_GRACE,
	PUSH_COOLDOWN,
	PUSH_TO_INFLATION
} from './balance';
import { CAPTURE_COST, canCapture } from './capture';
import { tickCountry } from './economy';
import { updateEndgame } from './endgame';
import { canEvolve, modifiers, node } from './evolutions';
import { insightForTransition } from './insight';
import { canPush, incomePerDay } from './money';
import { stepEuroFx } from './fx';
import { applyPhases, collapseEstimate } from './phases';
import { respondOnce } from './respond';
import { spreadOnce } from './spread';
import type { Command, CountryId, WorldState } from './types';
import type { TradeLinks } from './trade';

/** Stable order for command application: day, then kind, then country, then amount. */
function sortCommands(commands: Command[]): Command[] {
	// Total and content-based: two commands that differ in any field sort apart,
	// so insertion order can never change the world.
	const key = (c: Command) =>
		[
			c.day,
			c.kind,
			'country' in c ? c.country : '',
			'node' in c ? c.node : '',
			'ability' in c ? c.ability : '',
			'level' in c ? c.level : '',
			'amount' in c ? c.amount : 0
		].join(':');
	return [...commands].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

/**
 * Advances the world by whole days. Pure: the input state is never mutated.
 *
 * Pipeline per day: commands → economy → phases → spread → response →
 * credibility → endgame. The order is part of the determinism contract.
 */
export function advance(
	state: WorldState,
	days: number,
	commands: Command[],
	links: TradeLinks
): WorldState {
	const current: WorldState = structuredClone(state);
	const ordered = sortCommands(commands);

	for (let stepped = 0; stepped < days; stepped++) {
		// The run is over; the world stops moving rather than drifting past its ending.
		if (current.outcome) break;
		const today = ordered.filter((command) => command.day === current.day);
		const pushes = new Map<CountryId, number>();

		for (const command of today) {
			if (command.kind === 'push') {
				if (!canPush(current, command.country, command.amount)) continue;
				current.money -= command.amount;
				current.stats.pushes += 1;
				current.lastActionDay = current.day;

				const target = current.countries[command.country];
				const share = Math.max(target.gdpWeight, 0.0005);
				// The money is printed at once; the inflation it causes arrives over
				// the following weeks, which is why you cannot bankrupt a country in
				// twenty seconds of tapping.
				target.pushBacklog += (command.amount * PUSH_TO_INFLATION) / (share * 100);
				target.pushCooldownUntil = current.day + PUSH_COOLDOWN;
				target.pushedUntil = current.day + 180;
				continue;
			}

			if (command.kind === 'capture') {
				if (!canCapture(current, command.country, command.level)) continue;
				const cost = CAPTURE_COST[command.level];
				current.money -= cost.money;
				current.stats.captures += 1;
				current.lastActionDay = current.day;
				const target = current.countries[command.country];
				const firstCapture = target.capture === 0;
				target.capture = Math.min(1, target.capture + cost.capture);
				// The Fund takes a month to hear about it.
				target.imfUntil = Math.max(target.imfUntil, current.day + IMF_GRACE);
				if (firstCapture) current.insight += 4;
				continue;
			}

			if (command.kind === 'evolve') {
				if (!canEvolve(current, command.node)) continue;
				const definition = node(command.node)!;
				current.insight -= definition.cost;
				current.credibility -= definition.credibilityCost;
				current.evolutions.push(command.node);
				current.lastActionDay = current.day;
				continue;
			}

			if (command.kind === 'ability') {
				current.credibility = Math.max(0, current.credibility);
				const after = applyAbility(current, command.ability, command.country, links);
				current.stats.abilities += 1;
				Object.assign(current, after);
			}
		}

		// One currency, one rate: the euro moves once, before any member ticks.
		current.euroFx = stepEuroFx(current.euroFx, current.countries, current.credibility);

		const mods = modifiers(current);
		const ids = Object.keys(current.countries).sort();
		const ticked: WorldState['countries'] = {};
		const defaulted: CountryId[] = [];

		for (const id of ids) {
			const before = current.countries[id];
			// A dollarized country is frozen: its currency is gone, so it neither
			// inflates, earns, spreads nor pays out again.
			if (current.lost[id]) {
				ticked[id] = before;
				continue;
			}
			const tickedCountry = tickCountry(
				before,
				before.gdpWeight,
				current,
				pushes.get(id) ?? 0,
				mods
			);
			const after = applyPhases(tickedCountry, before.daysInPhase);

			if (after.phase !== before.phase) {
				current.insight += insightForTransition(before.phase, after.phase);
				current.events.push({
					day: current.day,
					kind:
						after.phase === 'fallen'
							? 'fall'
							: after.phase === 'default'
								? 'default'
								: 'phase',
					country: id,
					note: after.phase
				});
			}
			if (before.phase !== 'default' && after.phase === 'default') defaulted.push(id);
			ticked[id] = after;
		}

		const spread = spreadOnce({ ...current, countries: ticked }, links, defaulted, mods);
		current.countries = spread.countries;
		for (const id of ids) {
			const country = current.countries[id];
			country.collapseInDays = collapseEstimate(country);
		}

		const responded = respondOnce(current, defaulted);
		Object.assign(current, responded.state);
		current.events.push(...responded.events);

		// Credibility follows the worst headline the world can see.
		let weighted = 0;
		let worst = 0;
		for (const country of Object.values(current.countries)) {
			weighted += country.perceivedInflation * country.gdpWeight;
			worst = Math.max(worst, country.perceivedInflation);
		}
		if (worst > 5) {
			current.credibility -= CREDIBILITY_DECAY * (Math.log10(1 + worst) + weighted / 10) * (1 - mods.shield);
		} else {
			current.credibility = Math.min(100, current.credibility + CREDIBILITY_REGEN);
		}
		current.credibility = Math.max(0, Math.min(100, current.credibility));

		Object.assign(current, updateEndgame(current));

		current.money += incomePerDay(current);
		current.day += 1;
	}

	return current;
}

export type { TradeLinks };
