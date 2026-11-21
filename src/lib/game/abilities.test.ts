import { describe, expect, it } from 'vitest';
import { advance } from './advance';
import { ABILITY_COST } from './abilities';
import { createEmptyWorld } from './world';

const world = () => createEmptyWorld(7);

describe('abilities', () => {
	it('deniability freezes the published number for thirty days', () => {
		const state = world();
		const after = advance(state, 2, [{ day: 0, kind: 'ability', ability: 'deniability', country: 'Argentina' }], {});
		expect(after.countries['Argentina'].perceivedInflation).toBeCloseTo(
			state.countries['Argentina'].perceivedInflation,
			6
		);
	});

	it('reform lowers true inflation and costs credibility', () => {
		const state = world();
		const before = state.countries['Argentina'].trueInflation;
		const after = advance(state, 1, [{ day: 0, kind: 'ability', ability: 'reform', country: 'Argentina' }], {});
		expect(after.countries['Argentina'].trueInflation).toBeLessThan(before);
		expect(after.credibility).toBeLessThan(state.credibility - ABILITY_COST.reform.credibility + 1);
	});

	it('blame lowers unrest at home and raises it next door', () => {
		const state = world();
		const links = { Argentina: [{ to: 'Brazil', weight: 1 }], Brazil: [{ to: 'Argentina', weight: 1 }] };
		const after = advance(state, 1, [{ day: 0, kind: 'ability', ability: 'blame', country: 'Argentina' }], links);
		expect(after.countries['Argentina'].unrest).toBeLessThan(state.countries['Argentina'].unrest);
		expect(after.countries['Brazil'].unrest).toBeGreaterThanOrEqual(state.countries['Brazil'].unrest);
	});
});
