import { describe, expect, it } from 'vitest';
import { advance } from './advance';
import { CAPTURE_COST, canCapture } from './capture';
import { createEmptyWorld } from './world';

const links = {};
const world = () => ({ ...createEmptyWorld(7), money: 20 });

describe('capture', () => {
	it('raises capture and charges the treasury once', () => {
		const after = advance(world(), 1, [{ day: 0, kind: 'capture', country: 'Argentina', level: 'statistics' }], links);
		expect(after.countries['Argentina'].capture).toBeCloseTo(CAPTURE_COST.statistics.capture, 6);
		// Charged once; income may add a little back on the same tick.
		expect(after.money).toBeLessThanOrEqual(20 - CAPTURE_COST.statistics.money + 1);
		expect(after.money).toBeGreaterThan(20 - CAPTURE_COST.statistics.money - 1);
	});

	it('clamps capture at one and refuses a second office', () => {
		const state = world();
		state.countries['Argentina'].capture = 0.9;
		expect(canCapture(state, 'Argentina', 'statistics')).toBe(false);
	});

	it('refuses dead and dollarized countries', () => {
		const state = world();
		state.countries['Argentina'].phase = 'fallen';
		expect(canCapture(state, 'Argentina', 'governor')).toBe(false);

		const lost = world();
		lost.lost['Argentina'] = true;
		expect(canCapture(lost, 'Argentina', 'governor')).toBe(false);
	});

	it('makes the published number diverge from the true one', () => {
		const after = advance(world(), 3, [{ day: 0, kind: 'capture', country: 'Argentina', level: 'statistics' }], links);
		const argentina = after.countries['Argentina'];
		expect(argentina.capture).toBeGreaterThan(0);
		expect(argentina.perceivedInflation).toBeLessThan(argentina.trueInflation);
	});
});
