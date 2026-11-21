import { describe, expect, it } from 'vitest';
import { advance } from './advance';
import { collapseEstimate } from './phases';
import { respondOnce } from './respond';
import { createEmptyWorld } from './world';

const links = {};
const world = () => createEmptyWorld(7);

describe('regressions from review', () => {
	it('keeps the dread number alive as the world runs', () => {
		const after = advance(world(), 30, [], links);
		const withEstimate = Object.values(after.countries).filter(
			(c) => c.phase !== 'fallen' && c.phase !== 'default' && c.collapseInDays !== null
		);
		expect(withEstimate.length).toBeGreaterThan(0);
	});

	it('stops a dollarized country earning, spreading and inflating', () => {
		const state = world();
		state.lost['Argentina'] = true;
		const frozen = state.countries['Argentina'].trueInflation;
		const after = advance(state, 60, [], links);
		expect(after.countries['Argentina'].trueInflation).toBe(frozen);
		expect(after.money).toBeLessThanOrEqual(advance(world(), 60, [], links).money + 20);
	});

	it('gives a default and a dollarization one fate, not two', () => {
		const state = world();
		state.countries['Argentina'].reserves = 0;
		state.countries['Argentina'].perceivedInflation = 900;
		state.countries['Argentina'].capture = 0;
		const { state: after, events } = respondOnce(state, ['Argentina']);
		const mine = events.filter((e) => e.country === 'Argentina');
		expect(mine.length).toBeLessThanOrEqual(1);
		expect(after.lost['Argentina']).toBeUndefined();
	});

	it('does not care what order same-day evolutions arrive in', () => {
		const base = { ...world(), insight: 10 };
		const a = advance(base, 1, [
			{ day: 0, kind: 'evolve', node: 'bond-monetization' },
			{ day: 0, kind: 'evolve', node: 'deficit-spending' }
		], links);
		const b = advance(base, 1, [
			{ day: 0, kind: 'evolve', node: 'deficit-spending' },
			{ day: 0, kind: 'evolve', node: 'bond-monetization' }
		], links);
		expect(a.evolutions.sort()).toEqual(b.evolutions.sort());
	});

	it('does not let the whole tree turn a calm country into a hyperinflation', () => {
		const state = { ...world(), evolutions: [
			'deficit-spending', 'bond-monetization', 'wage-indexation', 'helicopter-drop', 'currency-union-break',
			'transitory', 'supply-chains', 'greedflation', 'base-effects', 'actually-deflation',
			'capture-statistics', 'friendly-governor', 'prosecute-auditor', 'emergency-powers', 'abolish-currency'
		] };
		state.countries['Switzerland'].trueInflation = 2;
		state.countries['Switzerland'].perceivedInflation = 2;
		let calm = state.countries['Switzerland'];
		for (let i = 0; i < 200; i++) calm = { ...calm, ...advance({ ...state, countries: { Switzerland: calm } }, 1, [], links).countries['Switzerland'] };
		expect(Number.isFinite(calm.trueInflation)).toBe(true);
		expect(calm.trueInflation).toBeLessThan(60);
	});
});
