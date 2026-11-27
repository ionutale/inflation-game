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

	it('clears', () => {
		saveWorld(world());
		clearWorld();
		expect(loadWorld()).toBeNull();
	});
});
