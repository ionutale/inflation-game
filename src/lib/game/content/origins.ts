export type OriginId = 'stimulus' | 'energy' | 'war' | 'emerging';

export interface Origin {
	id: OriginId;
	name: string;
	blurb: string;
	modifiers: Partial<{ money: number; credibility: number; push: number; spread: number }>;
}

export const ORIGINS: readonly Origin[] = [
	{
		id: 'stimulus',
		name: 'Pandemic stimulus',
		blurb: 'The money arrived before the goods did. You start solvent and trusted.',
		modifiers: { money: 20, credibility: 8 }
	},
	{
		id: 'energy',
		name: 'Energy shock',
		blurb: 'Every import bill is a transmission channel. Debt everywhere, and it travels.',
		modifiers: { spread: 0.5, credibility: -5 }
	},
	{
		id: 'war',
		name: 'War economy',
		blurb: 'Nobody is watching the statistics office. They are watching the border.',
		modifiers: { credibility: -20, money: 10 }
	},
	{
		id: 'emerging',
		name: 'Emerging market',
		blurb: 'Institutions you can buy, and prices already moving. The easiest place to begin.',
		modifiers: { money: 5, credibility: -5 }
	}
];
