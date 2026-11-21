import { describe, expect, it } from 'vitest';
import type { View } from './projection';
import {
	beginGesture,
	endGesture,
	moveGesture,
	stepMomentum,
	tapDistance,
	degreesPerPixel
} from './gestures';

const view = (): View => ({ rotation: { lambda: 0, phi: 0 }, zoom: 1, width: 390, height: 844 });
const p = (id: number, x: number, y: number) => ({ id, x, y });

describe('gestures', () => {
	it('rotates when one finger drags right', () => {
		let s = beginGesture({ pointers: [], view: view() }, p(1, 100, 400));
		s = moveGesture(s, p(1, 160, 400));
		expect(s.view.rotation.lambda).toBeGreaterThan(0);
		expect(s.view.rotation.phi).toBeCloseTo(0, 5);
	});

	it('tracks the finger one-to-one, so the land stays under it', () => {
		let s = beginGesture({ pointers: [], view: view() }, p(1, 100, 400));
		s = moveGesture(s, p(1, 200, 400));
		// 100px across a 144px-radius globe is 100/144 radians, not 100/144 × 180.
		expect(s.view.rotation.lambda).toBeCloseTo((100 / (390 * 0.37)) * (180 / Math.PI), 4);
	});

	it('exposes the same scale it applies', () => {
		expect(degreesPerPixel(view())).toBeCloseTo((180 / Math.PI) / (390 * 0.37), 6);
		expect(degreesPerPixel(view())).toBeLessThan(0.5);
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

describe('momentum', () => {
	const still = { lambda: 0, phi: 0 };

	it('keeps spinning after a fling', () => {
		const step = stepMomentum(view(), { lambda: 0.2, phi: 0 }, 16);
		expect(step.view.rotation.lambda).toBeGreaterThan(0);
		expect(step.done).toBe(false);
	});

	it('decays every frame', () => {
		let velocity = { lambda: 0.2, phi: 0 };
		const first = stepMomentum(view(), velocity, 16).velocity.lambda;
		velocity = { lambda: 0.2, phi: 0 };
		const later = stepMomentum(view(), { lambda: first, phi: 0 }, 16).velocity.lambda;
		expect(later).toBeLessThan(first);
	});

	it('comes to rest instead of spinning forever', () => {
		let current = view();
		let velocity = { lambda: 0.2, phi: 0.1 };
		let frames = 0;
		while (frames < 400) {
			const step = stepMomentum(current, velocity, 16);
			current = step.view;
			velocity = step.velocity;
			frames++;
			if (step.done) break;
		}
		expect(frames).toBeLessThan(400);
		expect(velocity.lambda).toBe(0);
	});

	it('is a no-op for a still finger', () => {
		const step = stepMomentum(view(), still, 16);
		expect(step.done).toBe(true);
		expect(step.view.rotation.lambda).toBe(0);
	});
});
