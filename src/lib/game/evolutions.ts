import { EVOLUTIONS, type EvolutionDefinition } from './content/evolutions';
import type { WorldState } from './types';

export type Branch = 'transmission' | 'narrative' | 'institutions';
export type Evolution = EvolutionDefinition;

export interface Modifiers {
	push: number;
	spread: number;
	indexation: number;
	conceal: number;
	shield: number;
}

const EMPTY: Modifiers = { push: 0, spread: 0, indexation: 0, conceal: 0, shield: 0 };

export { EVOLUTIONS };

export function owned(state: WorldState, id: string): boolean {
	return state.evolutions.includes(id);
}

export function node(id: string): Evolution | undefined {
	return EVOLUTIONS.find((e) => e.id === id);
}

/** All owned effects, summed. Computed once per day, not once per country. */
export function modifiers(state: WorldState): Modifiers {
	const total: Modifiers = { ...EMPTY };
	for (const id of state.evolutions) {
		const definition = node(id);
		if (!definition) continue;
		for (const key of Object.keys(total) as Array<keyof Modifiers>) {
			total[key] += definition.effect[key] ?? 0;
		}
	}
	return total;
}

export function canEvolve(state: WorldState, id: string): boolean {
	const definition = node(id);
	if (!definition) return false;
	if (owned(state, id)) return false;
	if (definition.requires && !owned(state, definition.requires)) return false;
	return state.insight >= definition.cost && state.credibility >= definition.credibilityCost;
}
