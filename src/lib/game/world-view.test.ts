import { describe, expect, it } from 'vitest';
import { createEmptyWorld } from './world';
import { worldCpi } from './world-view';

describe('world view', () => {
	it('is the output-weighted average of published inflation', () => {
		const world = createEmptyWorld(3);
		for (const country of Object.values(world.countries)) country.perceivedInflation = 7;
		expect(worldCpi(world)).toBeCloseTo(7, 6);

		world.countries['Argentina'].perceivedInflation = 300;
		expect(worldCpi(world)).toBeGreaterThan(7);
	});
});
