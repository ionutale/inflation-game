import { describe, expect, it } from 'vitest';
import { EVOLUTIONS, canEvolve, modifiers } from './evolutions';
import { createEmptyWorld } from './world';

const world = () => createEmptyWorld(1);

describe('evolutions', () => {
	it('has five tiers in each of three branches', () => {
		expect(EVOLUTIONS).toHaveLength(15);
		for (const branch of ['transmission', 'narrative', 'institutions'] as const) {
			expect(EVOLUTIONS.filter((e) => e.branch === branch)).toHaveLength(5);
		}
	});

	it('gates every node on a node one tier below it', () => {
		for (const evolution of EVOLUTIONS) {
			if (!evolution.requires) {
				expect(evolution.tier).toBe(1);
				continue;
			}
			const parent = EVOLUTIONS.find((e) => e.id === evolution.requires);
			expect(parent, evolution.id).toBeDefined();
			expect(parent!.tier).toBe(evolution.tier - 1);
			expect(parent!.branch).toBe(evolution.branch);
		}
	});

	it('is all-zero for a fresh world and sums owned effects', () => {
		expect(modifiers(world())).toEqual({ capture: 0, push: 0, spread: 0, indexation: 0, conceal: 0, shield: 0 });
		const state = { ...world(), evolutions: ['deficit-spending', 'transitory'] };
		expect(modifiers(state).push).toBeCloseTo(0.1, 6);
		expect(modifiers(state).shield).toBeCloseTo(0.1, 6);
	});

	it('makes capture work harder rather than hiding the world globally', async () => {
		const { describeEffect } = await import('./evolutions');
		const office = EVOLUTIONS.find((e) => e.id === 'capture-statistics')!;
		expect(office.effect.capture).toBeGreaterThan(0);
		expect(office.effect.conceal).toBeUndefined();
		expect(describeEffect(office.effect)).toContain('capture works');
	});

	it('refuses unaffordable, unowned, and already-owned nodes', () => {
		const state = world();
		expect(canEvolve({ ...state, insight: 0 }, 'bond-monetization')).toBe(false);
		expect(canEvolve({ ...state, insight: 10 }, 'bond-monetization')).toBe(false);
		expect(canEvolve({ ...state, insight: 10, evolutions: ['deficit-spending'] }, 'bond-monetization')).toBe(true);
		expect(canEvolve({ ...state, insight: 10, evolutions: ['deficit-spending'] }, 'deficit-spending')).toBe(false);
	});
});

describe('effect copy', () => {
	it('describes each node in plain words', async () => {
		const { describeEffect, EVOLUTIONS } = await import('./evolutions');
		for (const node of EVOLUTIONS) {
			expect(describeEffect(node.effect)).not.toContain('undefined');
			expect(describeEffect(node.effect).length).toBeGreaterThan(4);
		}
	});
});
