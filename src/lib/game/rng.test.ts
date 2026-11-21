import { describe, expect, it } from 'vitest';
import { nextFloat, nextRange, uniformFrom } from './rng';

describe('rng', () => {
	it('is a pure function of its seed', () => {
		const a = { s: 1234 };
		const b = { s: 1234 };
		expect([nextFloat(a), nextFloat(a), nextFloat(a)]).toEqual([
			nextFloat(b),
			nextFloat(b),
			nextFloat(b)
		]);
	});

	it('stays in range', () => {
		const state = { s: 42 };
		for (let i = 0; i < 1000; i++) {
			const v = nextFloat(state);
			expect(v).toBeGreaterThanOrEqual(0);
			expect(v).toBeLessThan(1);
		}
	});

	it('maps uniformFrom to [0,1) and is stable for a key', () => {
		expect(uniformFrom(7, 'Argentina')).toBe(uniformFrom(7, 'Argentina'));
		expect(uniformFrom(7, 'Argentina')).not.toBe(uniformFrom(7, 'Chile'));
		expect(nextRange({ s: 9 }, 2, 4)).toBeGreaterThanOrEqual(2);
		expect(nextRange({ s: 9 }, 2, 4)).toBeLessThan(4);
	});
});
