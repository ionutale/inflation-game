import { describe, expect, it } from 'vitest';
import type { View } from './projection';
import { beginGesture, endGesture, moveGesture, tapDistance } from './gestures';

const view = (): View => ({ rotation: { lambda: 0, phi: 0 }, zoom: 1, width: 390, height: 844 });
const p = (id: number, x: number, y: number) => ({ id, x, y });

describe('gestures', () => {
	it('rotates when one finger drags right', () => {
		let s = beginGesture({ pointers: [], view: view() }, p(1, 100, 400));
		s = moveGesture(s, p(1, 160, 400));
		expect(s.view.rotation.lambda).toBeGreaterThan(0);
		expect(s.view.rotation.phi).toBeCloseTo(0, 5);
	});

	it('rotates latitude when one finger drags down, without flipping past the pole', () => {
		let s = beginGesture({ pointers: [], view: view() }, p(1, 100, 400));
		s = moveGesture(s, p(1, 100, 5000));
		expect(s.view.rotation.phi).toBeLessThan(0);
		expect(Math.abs(s.view.rotation.phi)).toBeLessThanOrEqual(85);
	});

	it('scales rotation with zoom so the globe tracks the finger', () => {
		const drag = (zoom: number) => {
			let s = beginGesture({ pointers: [], view: { ...view(), zoom } }, p(1, 100, 400));
			s = moveGesture(s, p(1, 120, 400));
			return s.view.rotation.lambda;
		};
		expect(drag(4)).toBeLessThan(drag(1));
	});

	it('zooms in when two fingers spread', () => {
		let s = beginGesture({ pointers: [], view: view() }, p(1, 150, 400));
		s = beginGesture(s, p(2, 250, 400));
		s = moveGesture(s, p(1, 100, 400));
		s = moveGesture(s, p(2, 300, 400));
		expect(s.view.zoom).toBeGreaterThan(1);
	});

	it('never zooms past the limits', () => {
		let s = beginGesture({ pointers: [], view: view() }, p(1, 150, 400));
		s = beginGesture(s, p(2, 250, 400));
		s = moveGesture(s, p(1, -9000, 400));
		s = moveGesture(s, p(2, 9000, 400));
		expect(s.view.zoom).toBeLessThanOrEqual(8);
	});

	it('forgets a lifted pointer without losing the other', () => {
		let s = beginGesture({ pointers: [], view: view() }, p(1, 150, 400));
		s = beginGesture(s, p(2, 250, 400));
		s = endGesture(s, p(1, 150, 400));
		expect(s.pointers).toHaveLength(1);
		expect(s.pointers[0].id).toBe(2);
	});

	it('measures tap distance', () => {
		expect(tapDistance(p(1, 0, 0), p(1, 3, 4))).toBe(5);
	});
});
