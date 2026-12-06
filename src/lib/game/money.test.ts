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

	it('pays less when the economy is below potential', () => {
		const full = world();
		const slack = world();
		for (const c of Object.values(slack.countries)) c.outputGap = -15;
		expect(incomePerDay(slack)).toBeLessThan(incomePerDay(full));

		const deep = world();
		for (const c of Object.values(deep.countries)) c.outputGap = -100;
		expect(incomePerDay(deep)).toBeGreaterThanOrEqual(0.5 * (incomePerDay(full) - 0.5) + 0.5 - 1e-9);

		const hot = world();
		for (const c of Object.values(hot.countries)) c.outputGap = 100;
		expect(incomePerDay(hot)).toBeLessThanOrEqual(1.2 * incomePerDay(full) + 1e-9);
	});

	it('refuses a push into a defaulted or fallen country', () => {
		const state = world();
		state.countries['Argentina'].phase = 'default';
		expect(canPush(state, 'Argentina', 1)).toBe(false);
		expect(applyCommand(state, { day: 0, kind: 'push', country: 'Argentina', amount: 1 })).toBe(
			state
		);
	});

	it('refuses to print into an economy that uses someone else’s money', () => {
		const state = { ...world(), money: 1000 };
		expect(canPush(state, 'Ecuador', 1)).toBe(false);
		expect(canPush(state, 'Argentina', 1)).toBe(true);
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

describe('push cooldown', () => {
	it('refuses a second push before the economy has absorbed the first', () => {
		const state = world();
		state.countries['Brazil'].pushCooldownUntil = 30;
		expect(canPush(state, 'Brazil', 1)).toBe(false);
		state.day = 31;
		expect(canPush(state, 'Brazil', 1)).toBe(true);
	});
});
