import { describe, expect, it } from 'vitest';
import { respondOnce } from './respond';
import { createEmptyWorld } from './world';

const world = () => createEmptyWorld(7);

describe('the world responds', () => {
	it('raises rates everywhere when credibility collapses', () => {
		const state = { ...world(), credibility: 10 };
		const inflation = state.countries['Argentina'].trueInflation;
		const unrest = state.countries['Argentina'].unrest;
		const { state: after } = respondOnce(state);
		expect(after.countries['Argentina'].trueInflation).toBeLessThan(inflation);
		expect(after.countries['Argentina'].unrest).toBeGreaterThan(unrest);
	});

	it('sends the IMF to a captured, visibly acute country, once per cooldown', () => {
		const state = world();
		const country = state.countries['Argentina'];
		country.phase = 'acute';
		country.capture = 0.5;
		country.perceivedInflation = 60;
		country.imfUntil = 0;

		const { state: first } = respondOnce(state);
		expect(first.countries['Argentina'].capture).toBeLessThan(0.5);
		expect(first.countries['Argentina'].imfUntil).toBeGreaterThan(state.day);

		const { state: second } = respondOnce(first);
		expect(second.countries['Argentina'].capture).toBeCloseTo(first.countries['Argentina'].capture, 6);
	});

	it('abandons a currency even when the number is hidden', () => {
		const state = world();
		const country = state.countries['Argentina'];
		country.capture = 1;
		country.perceivedInflation = 0;
		country.trueInflation = 300;
		country.dollarization = 0.9;
		country.fxRegime = 'float';

		const { state: after } = respondOnce(state);
		expect(after.lost['Argentina']).toBe(true);
	});

	it('abandons a currency whose rate has already collapsed', () => {
		const state = world();
		const country = state.countries['Argentina'];
		country.capture = 1;
		country.trueInflation = 55;
		country.dollarization = 0.95;
		country.fx = 20000;
		country.fxRegime = 'float';
		const { state: after } = respondOnce(state);
		expect(after.lost['Argentina']).toBe(true);
	});

	it('does not re-abandon an economy that already uses foreign money', () => {
		const state = world();
		const country = state.countries['Ecuador'];
		country.trueInflation = 300;
		country.dollarization = 1;
		country.fxRegime = 'dollarized';

		const { state: after } = respondOnce(state);
		expect(after.lost['Ecuador']).toBeUndefined();
	});

	it('walls off a currency in flight, once', () => {
		const state = world();
		state.countries['Argentina'].phase = 'run';
		const { state: first } = respondOnce(state);
		expect(first.countries['Argentina'].controls).toBe(true);
		const { state: second } = respondOnce(first);
		expect(second.countries['Argentina'].controls).toBe(true);
	});

	it('loses a country that stops believing in its own money', () => {
		const state = world();
		state.countries['Argentina'].trueInflation = 900;
		state.countries['Argentina'].dollarization = 0.9;
		const { state: after } = respondOnce(state);
		expect(after.lost['Argentina']).toBe(true);
	});
});
