import { describe, expect, it } from 'vitest';
import { loadGeometry } from '../render/geometry';
import { buildOpenness, buildTradeLinks } from './trade';

describe('trade links', () => {
	it('gives every country neighbours whose weights sum to one', async () => {
		const links = buildTradeLinks(await loadGeometry());
		for (const [country, edges] of Object.entries(links)) {
			expect(edges.length).toBeGreaterThan(0);
			const total = edges.reduce((s, e) => s + e.weight, 0);
			expect(total, country).toBeCloseTo(1, 6);
			for (const e of edges) expect(e.to).not.toBe(country);
		}
	});

	it('is symmetric — if A trades with B, B trades with A', async () => {
		const links = buildTradeLinks(await loadGeometry());
		for (const [a, edges] of Object.entries(links)) {
			for (const { to } of edges) {
				expect(links[to].some((e) => e.to === a), `${a} → ${to}`).toBe(true);
			}
		}
	});

	it('weights neighbours by proximity, not uniformly', async () => {
		const links = buildTradeLinks(await loadGeometry());
		const germany = links['France'].find((e) => e.to === 'Germany')!;
		expect(germany.weight).toBeGreaterThan(0.01);
		expect(links['France'].find((e) => e.to === 'Brazil')).toBeUndefined();
	});

	it('measures how exposed each economy is, before normalising', async () => {
		const openness = buildOpenness(await loadGeometry());
		const values = Object.values(openness);
		expect(values.every((value) => value > 0 && value <= 1)).toBe(true);
		expect(Math.max(...values)).toBeCloseTo(1, 6);
		expect(openness['Germany']).toBeGreaterThan(openness['New Zealand']);
		expect(openness['Argentina']).toBeGreaterThan(0);
	});

	it('keeps the financial links distance gets wrong', async () => {
		const links = buildTradeLinks(await loadGeometry());
		expect(links['United States of America'].some((e) => e.to === 'China')).toBe(true);
		expect(links['China'].some((e) => e.to === 'United States of America')).toBe(true);
	});
});
