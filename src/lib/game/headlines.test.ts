import { describe, expect, it } from 'vitest';
import { headlineFor, tickerLine } from './headlines';
import type { WorldEvent } from './types';
import { createEmptyWorld } from './world';

const world = () => ({ ...createEmptyWorld(3), events: [] });
const event = (over: Partial<WorldEvent> = {}): WorldEvent => ({
	day: 12,
	kind: 'phase',
	country: 'Argentina',
	note: 'acute',
	...over
});

describe('headlines', () => {
	it('always fills its slots', () => {
		for (const note of ['warming', 'acute', 'run', 'default', 'fallen', 'world'] as const) {
			const line = headlineFor(world(), event({ note }));
			expect(line).not.toContain('{');
			expect(line.length).toBeGreaterThan(10);
		}
	});

	it('is deterministic for a day, and varies across countries', () => {
		const a = headlineFor(world(), event());
		expect(headlineFor(world(), event())).toBe(a);
		const names = new Set(
			['Argentina', 'Chile', 'Japan', 'Kenya'].map((country) =>
				headlineFor(world(), event({ country }))
			)
		);
		expect(names.size).toBeGreaterThan(1);
	});

	it('falls back to a wire line when nothing has happened', () => {
		expect(tickerLine(world())).not.toBe('');
		const withEvent = { ...world(), events: [event()] };
		expect(tickerLine(withEvent)).toBe(headlineFor(withEvent, event()));
	});
});
