import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './content/countries';
import { statsFor } from './content/stats';
import { applyCommand, canPush, incomePerDay } from './money';
import { createWorld } from './world';

const world = () =>
	createWorld({
		seed: 1,
		countries: COUNTRIES,
		links: {} as never,
		stats: (name) => statsFor(name, 1, 1)
	});

describe('money', () => {
	it('earns income from countries that are already inflating', () => {
		const calm = world();
		const hot = world();
		for (const c of Object.values(hot.countries)) {
			c.phase = 'acute';
			c.trueInflation = 80;
		}
		expect(incomePerDay(hot)).toBeGreaterThan(incomePerDay(calm));
	});

	it('refuses a push into a defaulted or fallen country', () => {
		const state = world();
		state.countries['Argentina'].phase = 'default';
		expect(canPush(state, 'Argentina', 1)).toBe(false);
		expect(applyCommand(state, { day: 0, kind: 'push', country: 'Argentina', amount: 1 })).toBe(
			state
		);
	});

	it('refuses a push that costs more than the treasury holds', () => {
		const state = { ...world(), money: 1 };
		expect(canPush(state, 'Brazil', 50)).toBe(false);
	});

	it('charges the treasury exactly once', () => {
		const state = { ...world(), money: 10 };
		const after = applyCommand(state, { day: 0, kind: 'push', country: 'Brazil', amount: 4 });
		expect(after.money).toBeCloseTo(6, 6);
		expect(state.money).toBe(10);
	});
});
