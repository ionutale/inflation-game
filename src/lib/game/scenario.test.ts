import { describe, expect, it } from 'vitest';
import { loadGeometry } from '../render/geometry';
import { advance } from './advance';
import { buildTradeLinks } from './trade';
import { worldFromContent } from './world';

const links = buildTradeLinks(await loadGeometry());
const createStandardWorld = (seed: number) => worldFromContent({ seed, links });

describe('a full run', () => {
	it('does nothing dramatic if the player never pushes', () => {
		const w = advance(createStandardWorld(7), 400, [], links);
		const hot = Object.values(w.countries).filter((c) => c.trueInflation > 25);
		expect(hot.length).toBeLessThan(12);
		expect(Object.values(w.countries).some((c) => c.phase === 'fallen')).toBe(false);
	});

	it('cascades when the player keeps printing', () => {
		// A player who spends their income: five billion every five days into the
		// largest vulnerable economy. Sparse pushes cannot outrun stabilisation.
		const commands = Array.from({ length: 120 }, (_, i) => ({
			day: i * 5,
			kind: 'push' as const,
			country: 'Brazil',
			amount: 5
		}));
		const w = advance(createStandardWorld(7), 600, commands, links);
		const acutePlus = Object.values(w.countries).filter((c) =>
			['acute', 'run', 'default', 'fallen'].includes(c.phase)
		);
		expect(acutePlus.length).toBeGreaterThan(10);
		expect(w.credibility).toBeLessThan(90);
	});

	it('never produces NaN, Infinity or a negative number anywhere', () => {
		const w = advance(createStandardWorld(3), 900, [], links);
		for (const c of Object.values(w.countries)) {
			for (const [key, value] of Object.entries(c)) {
				if (typeof value === 'number') {
					expect(Number.isFinite(value), `${c.id}.${key}`).toBe(true);
					expect(value, `${c.id}.${key}`).toBeGreaterThanOrEqual(0);
				}
			}
		}
	});

	it('runs 900 days in under a second', () => {
		const started = performance.now();
		advance(createStandardWorld(3), 900, [], links);
		expect(performance.now() - started).toBeLessThan(1000);
	});
});
