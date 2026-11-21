import { describe, expect, it } from 'vitest';
import { respondOnce } from './respond';
import { createEmptyWorld } from './world';

const links = {};
const world = () => createEmptyWorld(7);

describe('the world responds', () => {
	it('raises rates everywhere when credibility collapses', () => {
		const state = { ...world(), credibility: 10 };
		const { state: after } = respondOnce(state, links);
		expect(after.countries['Argentina'].trueInflation).toBeLessThan(
			state.countries['Argentina'].trueInflation
		);
		expect(after.countries['Argentina'].unrest).toBeGreaterThan(state.countries['Argentina'].unrest);
	});

	it('sends the IMF to a captured, visibly acute country, once per cooldown', () => {
		const state = world();
		const country = state.countries['Argentina'];
		country.phase = 'acute';
		country.capture = 0.5;
		country.perceivedInflation = 60;
		country.imfUntil = 0;

		const { state: first } = respondOnce(state, links);
		expect(first.countries['Argentina'].capture).toBeLessThan(0.5);
		expect(first.countries['Argentina'].imfUntil).toBeGreaterThan(state.day);

		const { state: second } = respondOnce(first, links);
		expect(second.countries['Argentina'].capture).toBeCloseTo(first.countries['Argentina'].capture, 6);
	});

	it('walls off a currency in flight, once', () => {
		const state = world();
		state.countries['Argentina'].phase = 'run';
		const { state: first } = respondOnce(state, links);
		expect(first.countries['Argentina'].controls).toBe(true);
		const { state: second } = respondOnce(first, links);
		expect(second.countries['Argentina'].controls).toBe(true);
	});

	it('loses a country that stops believing in its own money', () => {
		const state = world();
		state.countries['Argentina'].perceivedInflation = 900;
		state.countries['Argentina'].capture = 0;
		const { state: after } = respondOnce(state, links);
		expect(after.lost['Argentina']).toBe(true);
	});
});
