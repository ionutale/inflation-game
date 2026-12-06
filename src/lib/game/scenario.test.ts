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

	it('never lets the world fail on its own, and keeps every currency finite', () => {
		// The stagnation check runs after the day's tick, so day 400 is observed
		// on the 401st step.
		const w = advance(createStandardWorld(7), 401, [], links);
		expect(w.outcome).toBe('stagnant');
		expect(collapsed(w)).toBe(0);
		for (const c of Object.values(w.countries)) {
			expect(Number.isFinite(c.fx), c.id).toBe(true);
			expect(c.fx, c.id).toBeGreaterThanOrEqual(1);
			expect(Number.isFinite(c.trueInflation), c.id).toBe(true);
			expect(Number.isFinite(c.perceivedInflation), c.id).toBe(true);
			expect(c.dollarization, c.id).toBeGreaterThanOrEqual(0);
			expect(c.dollarization, c.id).toBeLessThanOrEqual(1);
		}
		expect(Number.isFinite(w.euroFx)).toBe(true);
		// A currency that saturates is a bug, not a hyperinflation. Anything still
		// alive has a readable rate; at most one already-broken economy abandoned
		// its money on its own.
		for (const c of Object.values(w.countries)) {
			expect(c.fx, c.id).toBeLessThan(1e6);
			if (!w.lost[c.id]) expect(c.fx, c.id).toBeLessThan(10000);
		}
		expect(Object.values(w.lost).filter(Boolean).length).toBeLessThanOrEqual(1);
	});

	it('ends hotter when the central bank has been captured', () => {
		const push = [{ day: 0, kind: 'push' as const, country: 'Argentina', amount: 100 }];
		const run = (independence: number) => {
			const start = createStandardWorld(7);
			start.money = 500;
			start.countries['Argentina'].cbIndependence = independence;
			return advance(start, 120, push, links).countries['Argentina'];
		};
		const captured = run(0.05);
		const credible = run(0.95);
		expect(captured.trueInflation).toBeGreaterThan(credible.trueInflation);
		expect(captured.policyRate - captured.expectedInflation).toBeLessThan(0);
	});

	it('lets debt alone put a calm country on the road to a run', () => {
		const start = createStandardWorld(7);
		const country = start.countries['Switzerland'];
		country.debtToGdp = 400;
		country.trueInflation = 2.5;
		country.perceivedInflation = 2.5;
		country.expectedInflation = 2.5;
		const w = advance(start, 700, [], links);
		const after = w.countries['Switzerland'];
		expect(['acute', 'run', 'default']).toContain(after.phase);
	});

	it('costs jobs even when inflation cools without the player', () => {
		const early = advance(createStandardWorld(7), 60, [], links).countries['Argentina'];
		expect(early.trueInflation).toBeLessThan(120);
		expect(early.unemployment).toBeGreaterThan(7.4);
	});

	it('costs jobs to force moderate inflation down', () => {
		// In a hyperinflation the supply shock dominates and stabilisation can be
		// expansionary; the trade-off belongs to the moderate range, where the
		// surprise is larger than the supply relief.
		const reforms = [0, 60].map((day) => ({
			day,
			kind: 'ability' as const,
			ability: 'reform' as const,
			country: 'Brazil'
		}));
		const run = (extra: typeof reforms) => {
			const start = createStandardWorld(7);
			start.money = 100;
			return advance(
				start,
				180,
				[{ day: 0, kind: 'push' as const, country: 'Brazil', amount: 20 }, ...extra],
				links
			).countries['Brazil'];
		};
		const squeezed = run(reforms);
		const loose = run([]);
		expect(squeezed.trueInflation).toBeLessThan(loose.trueInflation);
		expect(squeezed.outputGap).toBeLessThan(loose.outputGap);
		expect(squeezed.unemployment).toBeGreaterThan(loose.unemployment);
	});

	it('keeps output and jobs inside their bounds', () => {
		const w = advance(createStandardWorld(3), 900, [], links);
		for (const c of Object.values(w.countries)) {
			expect(Number.isFinite(c.outputGap), c.id).toBe(true);
			expect(c.outputGap, c.id).toBeGreaterThanOrEqual(-15);
			expect(c.outputGap, c.id).toBeLessThanOrEqual(10);
			expect(Number.isFinite(c.unemployment), c.id).toBe(true);
			expect(c.unemployment, c.id).toBeGreaterThanOrEqual(0);
			expect(c.unemployment, c.id).toBeLessThanOrEqual(40);
		}
	});

	it('keeps beliefs, rates and debt inside their bounds', () => {
		const w = advance(createStandardWorld(3), 900, [], links);
		for (const c of Object.values(w.countries)) {
			expect(Number.isFinite(c.expectedInflation), c.id).toBe(true);
			expect(c.expectedInflation, c.id).toBeGreaterThanOrEqual(0);
			expect(Number.isFinite(c.policyRate), c.id).toBe(true);
			expect(c.policyRate, c.id).toBeGreaterThanOrEqual(0);
			expect(c.policyRate, c.id).toBeLessThanOrEqual(200);
			expect(Number.isFinite(c.debtToGdp), c.id).toBe(true);
			expect(c.debtToGdp, c.id).toBeGreaterThanOrEqual(0);
			expect(c.debtToGdp, c.id).toBeLessThanOrEqual(400);
		}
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
		// One economy at a time, as a player actually plays: printing all six in
		// rotation never beats anyone's central bank.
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
		// A run that has already built its income, which is the real gate.
		const start = createStandardWorld(7);
		start.money = 4000;
		const w = advance(start, 1100, commands, links);
		expect(w.outcome).toBe('win');
		expect(w.day).toBeLessThan(1100);
	});

	it('devalues a country the player actually prints into', () => {
		const start = createStandardWorld(7);
		start.money = 500;
		const w = advance(
			start,
			120,
			[{ day: 0, kind: 'push', country: 'Argentina', amount: 100 }],
			links
		);
		expect(w.countries['Argentina'].fx).toBeGreaterThan(110);
		expect(w.countries['Argentina'].depreciation).toBeGreaterThan(0);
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
					// The output gap is the one number that is meant to go negative.
					if (key !== 'outputGap') expect(value, `${c.id}.${key}`).toBeGreaterThanOrEqual(0);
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
