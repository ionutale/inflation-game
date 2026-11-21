import { describe, expect, it } from 'vitest';
import { advance } from './advance';
import { COUNTRIES } from './content/countries';
import { statsFor } from './content/stats';
import { createWorld } from './world';

const world = (seed = 1) =>
	createWorld({
		seed,
		countries: COUNTRIES,
		links: {} as never,
		stats: (name) => statsFor(name, 1, seed)
	});

describe('advance', () => {
	it('is pure and deterministic', () => {
		const a = advance(world(3), 50);
		const b = advance(world(3), 50);
		expect(JSON.stringify(a)).toBe(JSON.stringify(b));
		expect(world(3).day).toBe(0);
	});

	it('advances the day counter one per tick', () => {
		expect(advance(world(), 7).day).toBe(7);
	});

	it('applies a command on its day only', () => {
		const pushed = advance(world(), 3, [
			{ day: 2, kind: 'push', country: 'Argentina', amount: 5 }
		]);
		const plain = advance(world(), 3);
		expect(pushed.countries['Argentina'].trueInflation).toBeGreaterThan(
			plain.countries['Argentina'].trueInflation
		);
	});

	it('does not care what order commands arrive in', () => {
		const a = advance(world(), 20, [
			{ day: 2, kind: 'push', country: 'Argentina', amount: 2 },
			{ day: 2, kind: 'push', country: 'Brazil', amount: 3 }
		]);
		const b = advance(world(), 20, [
			{ day: 2, kind: 'push', country: 'Brazil', amount: 3 },
			{ day: 2, kind: 'push', country: 'Argentina', amount: 2 }
		]);
		expect(JSON.stringify(a)).toBe(JSON.stringify(b));
	});
});
