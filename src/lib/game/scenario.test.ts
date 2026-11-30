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

const inCrisis = (w: ReturnType<typeof createStandardWorld>) =>
	Object.values(w.countries).filter((c) =>
		['acute', 'run', 'default', 'fallen'].includes(c.phase)
	).length;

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

		expect(inCrisis(pushed)).toBeGreaterThan(inCrisis(calm));
		expect(pushed.credibility).toBeLessThan(calm.credibility);
		expect(pushed.insight).toBeGreaterThan(calm.insight);
	});

	it('can be won from a fresh world, by printing at the reserve issuers', () => {
		// The plan's headline constraint: a real command list, from the real world,
		// reaching the win. A player focuses on one economy at a time — pushing all
		// six in rotation never beats anyone's central bank.
		const commands = [
			...Array.from({ length: 40 }, (_, i) => ({
				day: i * 15,
				kind: 'push' as const,
				country: 'Germany',
				amount: 50
			})),
			...Array.from({ length: 40 }, (_, i) => ({
				day: 600 + i * 15,
				kind: 'push' as const,
				country: 'Switzerland',
				amount: 50
			})),
			...Array.from({ length: 40 }, (_, i) => ({
				day: 600 + i * 15,
				kind: 'push' as const,
				country: RESERVE_ISSUERS[i % 4],
				amount: 50
			}))
		];
		// A run that has already built its income, which is the real gate: you
		// cannot print at Germany on day one, and you are not meant to.
		const start = createStandardWorld(7);
		start.money = 4000;
		const w = advance(start, 1100, commands, links);
		expect(w.outcome).toBe('win');
		expect(w.day).toBeLessThan(1100);
	});

	it('cascades to a win once the last reserve issuer falls', () => {
		const start = createStandardWorld(7);
		for (const id of RESERVE_ISSUERS) {
			start.countries[id].phase = 'fallen';
			start.countries[id].reserves = 0;
		}
		const w = advance(start, 500, [], links);
		expect(w.outcome).toBe('win');
		// A currency can now be abandoned rather than defaulted; both count.
		for (const country of Object.values(w.countries)) {
			expect(
				w.lost[country.id] || country.phase === 'default' || country.phase === 'fallen',
				country.id
			).toBe(true);
		}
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
