import type { Branch } from '../evolutions';

export interface EvolutionDefinition {
	id: string;
	branch: Branch;
	tier: 1 | 2 | 3 | 4 | 5;
	name: string;
	cost: number;
	credibilityCost: number;
	requires?: string;
	effect: Partial<Record<'capture' | 'push' | 'spread' | 'indexation' | 'conceal' | 'shield', number>>;
}

/** Five tiers per branch, each gated on the one before it. */
export const EVOLUTIONS: readonly EvolutionDefinition[] = [
	// TRANSMISSION — how fast money and prices move
	{ id: 'deficit-spending', branch: 'transmission', tier: 1, name: 'Deficit spending', cost: 0, credibilityCost: 0, effect: { push: 0.1 } },
	{ id: 'bond-monetization', branch: 'transmission', tier: 2, name: 'Bond monetization', cost: 3, credibilityCost: 3, requires: 'deficit-spending', effect: { push: 0.15 } },
	{ id: 'wage-indexation', branch: 'transmission', tier: 3, name: 'Wage indexation', cost: 5, credibilityCost: 5, requires: 'bond-monetization', effect: { indexation: 0.2 } },
	{ id: 'helicopter-drop', branch: 'transmission', tier: 4, name: 'Helicopter drop', cost: 8, credibilityCost: 8, requires: 'wage-indexation', effect: { push: 0.25 } },
	{ id: 'currency-union-break', branch: 'transmission', tier: 5, name: 'Currency union break', cost: 12, credibilityCost: 10, requires: 'helicopter-drop', effect: { spread: 0.2 } },

	// NARRATIVE — keeping the published number down
	{ id: 'transitory', branch: 'narrative', tier: 1, name: '"Transitory"', cost: 0, credibilityCost: 0, effect: { shield: 0.1 } },
	{ id: 'supply-chains', branch: 'narrative', tier: 2, name: '"Supply chains"', cost: 3, credibilityCost: 3, requires: 'transitory', effect: { shield: 0.1 } },
	{ id: 'greedflation', branch: 'narrative', tier: 3, name: '"Greedflation"', cost: 5, credibilityCost: 5, requires: 'supply-chains', effect: { conceal: 0.15 } },
	{ id: 'base-effects', branch: 'narrative', tier: 4, name: '"Base effects"', cost: 8, credibilityCost: 8, requires: 'greedflation', effect: { shield: 0.15 } },
	{ id: 'actually-deflation', branch: 'narrative', tier: 5, name: '"It is actually deflation"', cost: 12, credibilityCost: 10, requires: 'base-effects', effect: { conceal: 0.25 } },

	// INSTITUTIONS — making it permanent
	{ id: 'capture-statistics', branch: 'institutions', tier: 1, name: 'Capture the statistics office', cost: 0, credibilityCost: 0, effect: { capture: 0.2 } },
	{ id: 'friendly-governor', branch: 'institutions', tier: 2, name: 'Friendly central banker', cost: 4, credibilityCost: 4, requires: 'capture-statistics', effect: { capture: 0.15 } },
	{ id: 'prosecute-auditor', branch: 'institutions', tier: 3, name: 'Prosecute the auditor', cost: 6, credibilityCost: 6, requires: 'friendly-governor', effect: { shield: 0.15 } },
	{ id: 'emergency-powers', branch: 'institutions', tier: 4, name: 'Emergency powers', cost: 9, credibilityCost: 8, requires: 'prosecute-auditor', effect: { capture: 0.25 } },
	{ id: 'abolish-currency', branch: 'institutions', tier: 5, name: 'Abolish the currency', cost: 14, credibilityCost: 12, requires: 'emergency-powers', effect: { spread: 0.3 } }
];
