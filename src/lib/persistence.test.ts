import { beforeEach, describe, expect, it } from 'vitest';
import { createEmptyWorld } from './game/world';
import { clearWorld, loadWorld, SAVE_KEY, saveWorld } from './persistence';

const world = () => ({ ...createEmptyWorld(3), day: 42, insight: 7, evolutions: ['deficit-spending'], lost: { Chile: true } });

describe('persistence', () => {
	beforeEach(() => localStorage.clear());

	it('round-trips the world exactly', () => {
		const w = world();
		expect(saveWorld(w)).toBe(true);
		expect(JSON.stringify(loadWorld())).toBe(JSON.stringify(w));
	});

	it('ignores absence, corruption and version drift', () => {
		expect(loadWorld()).toBeNull();
		localStorage.setItem(SAVE_KEY, 'not json');
		expect(loadWorld()).toBeNull();
		localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 999, world: world() }));
		expect(loadWorld()).toBeNull();
	});

	it('gives a pre-currency save a coherent currency', () => {
		const legacy = world();
		for (const country of Object.values(legacy.countries)) {
			delete (country as Partial<typeof country>).fx;
			delete (country as Partial<typeof country>).officialFx;
			delete (country as Partial<typeof country>).dollarization;
			delete (country as Partial<typeof country>).depreciation;
			delete (country as Partial<typeof country>).fxRegime;
			delete (country as Partial<typeof country>).expectedInflation;
			delete (country as Partial<typeof country>).policyRate;
			delete (country as Partial<typeof country>).outputGap;
			delete (country as Partial<typeof country>).unemployment;
		}
		delete (legacy as Partial<typeof legacy>).euroFx;
		delete (legacy as Partial<typeof legacy>).openness;
		localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, world: legacy }));

		const loaded = loadWorld()!;
		expect(loaded.euroFx).toBe(100);
		expect(loaded.openness).toEqual({});
		for (const c of Object.values(loaded.countries)) {
			expect(c.fx).toBe(100);
			expect(c.officialFx).toBe(100);
			expect(c.dollarization).toBe(0);
			expect(c.depreciation).toBe(0);
		}
		expect(loaded.countries['Germany'].fxRegime).toBe('euro');
		for (const c of Object.values(loaded.countries)) {
			expect(Number.isFinite(c.expectedInflation)).toBe(true);
			expect(c.expectedInflation).toBeCloseTo(c.trueInflation, 6);
			expect(Number.isFinite(c.policyRate)).toBe(true);
			expect(c.outputGap).toBe(0);
			expect(c.unemployment).toBeGreaterThanOrEqual(5);
			expect(c.unemployment).toBeLessThanOrEqual(25);
		}
		expect(loaded.countries['Argentina'].fxRegime).toBe('float');
	});

	it('clears', () => {
		saveWorld(world());
		clearWorld();
		expect(loadWorld()).toBeNull();
	});
});
