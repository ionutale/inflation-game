import { describe, expect, it } from 'vitest';
import { isDoubleTap } from './tap';

describe('tap', () => {
	it('ignores a quick second tap in the same place', () => {
		expect(isDoubleTap({ at: 1000, x: 100, y: 400 }, 1120, 104, 402)).toBe(true);
	});

	it('allows a quick second tap somewhere else — that is a new choice', () => {
		expect(isDoubleTap({ at: 1000, x: 100, y: 400 }, 1120, 260, 520)).toBe(false);
	});

	it('allows a slow second tap even in the same place', () => {
		expect(isDoubleTap({ at: 1000, x: 100, y: 400 }, 1400, 100, 400)).toBe(false);
	});

	it('never treats the first tap as a double tap', () => {
		expect(isDoubleTap(null, 50, 10, 10)).toBe(false);
	});
});
