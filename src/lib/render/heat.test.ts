import { describe, expect, it } from 'vitest';
import { heatColor, heatEdge } from './heat';

describe('heat', () => {
	it('maps each level to a distinct colour', () => {
		const colors = [0, 1, 2, 3].map((h) => heatColor(h as 0 | 1 | 2 | 3));
		expect(new Set(colors).size).toBe(4);
	});

	it('raises a visible edge for every level above calm', () => {
		expect(heatEdge(0)).not.toBe(heatEdge(1));
		expect(heatEdge(3)).toMatch(/^#/);
	});
});
