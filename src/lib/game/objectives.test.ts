import { describe, expect, it } from 'vitest';
import { objectives } from './objectives';
import { createEmptyWorld } from './world';

describe('objectives', () => {
	it('starts with nothing done', () => {
		const list = objectives(createEmptyWorld(1));
		expect(list).toHaveLength(4);
		expect(list.every((o) => !o.done)).toBe(true);
	});

	it('completes when the world changes', () => {
		const world = createEmptyWorld(1);
		world.countries['United States of America'].trueInflation = 140;
		world.countries['Argentina'].phase = 'run';
		for (const name of ['Chile', 'Peru', 'Brazil']) world.countries[name].capture = 0.5;

		const list = objectives(world);
		expect(list.find((o) => o.id === 'major-100')?.done).toBe(true);
		expect(list.find((o) => o.id === 'break-one')?.done).toBe(true);
		expect(list.find((o) => o.id === 'capture-3')?.done).toBe(true);
		expect(list.find((o) => o.id === 'bankrupt-5')?.done).toBe(false);
	});
});
