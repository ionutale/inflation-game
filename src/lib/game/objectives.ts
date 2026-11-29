import { TIER_ONE } from './endgame';
import type { WorldState } from './types';

export interface Objective {
	id: string;
	title: string;
	hint: string;
	/** 0..1 */
	progress: number;
	done: boolean;
	reward: number;
}

/**
 * Three visible goals, derived from the world every day. They exist so the win
 * condition stops being a secret: each one is a step on the way to it.
 */
export function objectives(world: WorldState): Objective[] {
	const mine = (id: string) => world.countries[id]?.trueInflation ?? 0;
	const major = Math.max(...TIER_ONE.map(mine));

	const offices = Object.values(world.countries).filter((c) => c.capture >= 0.4).length;
	const broken = Object.values(world.countries).filter(
		(c) => c.phase === 'run' || c.phase === 'default' || c.phase === 'fallen'
	).length;
	const bankrupt = Object.values(world.countries).filter(
		(c) => c.phase === 'default' || c.phase === 'fallen'
	).length;

	return [
		{
			id: 'major-100',
			title: 'Push a major economy past 100%',
			hint: 'Any of the twelve Tier-1 countries',
			progress: Math.min(1, major / 100),
			done: major >= 100,
			reward: 5
		},
		{
			id: 'capture-3',
			title: 'Capture three statistics offices',
			hint: 'Buy influence in three countries',
			progress: Math.min(1, offices / 3),
			done: offices >= 3,
			reward: 5
		},
		{
			id: 'break-one',
			title: 'Force a currency run',
			hint: 'Pressure above 80% in any country',
			progress: Math.min(1, broken),
			done: broken >= 1,
			reward: 6
		},
		{
			id: 'bankrupt-5',
			title: 'Bankrupt five countries',
			hint: 'They stop paying, not just inflating',
			progress: Math.min(1, bankrupt / 5),
			done: bankrupt >= 5,
			reward: 8
		}
	];
}
