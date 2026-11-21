import { describe, expect, it } from 'vitest';
import { GameStore } from './game.svelte';

const store = () => new GameStore(1);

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

	it('pauses when speed is zero', () => {
		const s = store();
		s.setSpeed(0);
		s.advanceBy(5000);
		expect(s.world.day).toBe(0);
	});
});
