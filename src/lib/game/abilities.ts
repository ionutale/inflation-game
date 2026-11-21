import type { TradeLinks } from './trade';
import type { AbilityName, CountryId, WorldState } from './types';

export const ABILITY_COST: Record<AbilityName, { credibility: number }> = {
	deniability: { credibility: 8 },
	blame: { credibility: 5 },
	reform: { credibility: 6 }
};

export function canUseAbility(state: WorldState, ability: AbilityName, country: CountryId): boolean {
	const target = state.countries[country];
	const cost = ABILITY_COST[ability];
	if (!target || !cost) return false;
	if (target.phase === 'default' || target.phase === 'fallen') return false;
	if (state.lost[country]) return false;
	return state.credibility >= cost.credibility;
}

/**
 * Deniability buys thirty days of calm by freezing the published figure.
 * Blame moves unrest onto a scapegoat and its neighbours. Reform pretends to
 * tighten: inflation falls a fifth, and the printed money stays printed.
 */
export function applyAbility(
	state: WorldState,
	ability: AbilityName,
	country: CountryId,
	links: TradeLinks
): WorldState {
	if (!canUseAbility(state, ability, country)) return state;
	const next = structuredClone(state);
	next.credibility -= ABILITY_COST[ability].credibility;
	next.lastActionDay = next.day;

	const target = next.countries[country];
	if (ability === 'deniability') {
		next.deniabilityUntil = next.day + 30;
	}
	if (ability === 'reform') {
		target.trueInflation *= 0.8;
	}
	if (ability === 'blame') {
		target.unrest = Math.max(0, target.unrest - 0.2);
		for (const edge of links[country] ?? []) {
			const neighbour = next.countries[edge.to];
			if (neighbour) neighbour.unrest = Math.min(1, neighbour.unrest + 0.05 * edge.weight);
		}
	}
	return next;
}
