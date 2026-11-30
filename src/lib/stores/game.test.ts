import { describe, expect, it } from 'vitest';
import { saveWorld } from '../persistence';
import { GameStore } from './game.svelte';

const store = () => {
	const game = new GameStore(1);
	game.begin('stimulus', 'Argentina');
	return game;
};

describe('game store loop', () => {
	it('consumes one day per second at 1x', () => {
		const s = store();
		s.advanceBy(1000);
		expect(s.world.day).toBe(1);
	});

	it('scales with speed', () => {
		const s = store();
		s.setSpeed(4);
		s.advanceBy(1000);
		expect(s.world.day).toBe(4);
	});

	it('caps a long stall instead of fast-forwarding the world', () => {
		const s = store();
		s.advanceBy(600_000);
		expect(s.world.day).toBeLessThanOrEqual(8);
	});

	it('drops the backlog so the next frame does not catch up too', () => {
		const s = store();
		s.advanceBy(600_000);
		const after = s.world.day;
		s.advanceBy(16);
		expect(s.world.day).toBe(after);
	});

	it('does not tick before a run has begun', () => {
		const game = new GameStore(1);
		game.advanceBy(5000);
		expect(game.world.day).toBe(0);
		expect(game.started).toBe(false);
	});

	it('saves and resumes the same day', () => {
		const game = store();
		game.advanceBy(3000);
		game.setSpeed(0);
		const day = game.world.day;
		const next = new GameStore(1);
		expect(next.resume()).toBe(true);
		expect(next.world.day).toBe(day);
	});

	it('restores trade openness for saves written before the currency', async () => {
		localStorage.clear();
		const game = new GameStore(1);
		await game.load();
		game.begin('stimulus', 'Argentina');
		saveWorld({ ...game.world, openness: {} });

		const resumed = new GameStore(2);
		await resumed.load();
		expect(resumed.resume()).toBe(true);
		expect(Object.keys(resumed.world.openness).length).toBeGreaterThan(100);
	});

	it('pauses when speed is zero', () => {
		const s = store();
		s.setSpeed(0);
		s.advanceBy(5000);
		expect(s.world.day).toBe(0);
	});
});
