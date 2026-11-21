import { describe, expect, it } from 'vitest';
import { loadGeometry } from '../render/geometry';
import { advance } from './advance';
import { RESERVE_ISSUERS } from './endgame';
import { buildTradeLinks } from './trade';
import { worldFromContent } from './world';

const links = buildTradeLinks(await loadGeometry());
const createStandardWorld = (seed: number) => worldFromContent({ seed, links });

const cpi = (w: ReturnType<typeof createStandardWorld>) =>
	Object.values(w.countries).reduce((sum, c) => sum + c.perceivedInflation * c.gdpWeight, 0);

const collapsed = (w: ReturnType<typeof createStandardWorld>) =>
	Object.values(w.countries).filter((c) => c.phase === 'default' || c.phase === 'fallen').length;

describe('a full run', () => {
	it('does nothing dramatic if the player never pushes', () => {
		const w = advance(createStandardWorld(7), 400, [], links);
		expect(cpi(w)).toBeLessThan(150);
		expect(collapsed(w)).toBeLessThanOrEqual(2);
		const hot = Object.values(w.countries).filter((c) => c.trueInflation > 25);
		expect(hot.length).toBeLessThan(12);
	});

	it('is worse when the player keeps printing', () => {
		const budget = Array.from({ length: 80 }, (_, i) => ({
			day: i * 5,
			kind: 'push' as const,
			country: 'Brazil',
			amount: 5
		}));
		const calm = advance(createStandardWorld(7), 400, [], links);
		const pushed = advance(createStandardWorld(7), 400, budget, links);

		expect(collapsed(pushed)).toBeGreaterThan(collapsed(calm));
		expect(pushed.credibility).toBeLessThan(calm.credibility);
	});

	it('cascades to a win once the last reserve issuer falls', () => {
		const start = createStandardWorld(7);
		for (const id of RESERVE_ISSUERS) {
			start.countries[id].phase = 'fallen';
			start.countries[id].reserves = 0;
		}
		const w = advance(start, 500, [], links);
		expect(w.outcome).toBe('win');
		expect(Object.values(w.lost).filter(Boolean)).toHaveLength(0);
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
