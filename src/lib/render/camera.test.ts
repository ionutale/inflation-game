import { describe, expect, it } from 'vitest';
import { FLIGHT_MS, flyTo, targetRotationFor } from './camera';
import { loadGeometry } from './geometry';
import type { View } from './projection';

const view: View = { rotation: { lambda: 0, phi: 0 }, zoom: 1, width: 390, height: 844 };

describe('camera', () => {
	it('lands exactly on the target at progress 1', async () => {
		const argentina = (await loadGeometry()).find((g) => g.name === 'Argentina')!;
		const end = flyTo(view, { country: argentina, zoom: 2.6 }, 1);
		const expected = targetRotationFor(argentina);
		expect(end.rotation.lambda).toBeCloseTo(expected.lambda, 5);
		expect(end.rotation.phi).toBeCloseTo(expected.phi, 5);
		expect(end.zoom).toBeCloseTo(2.6, 5);
	});

	it('starts exactly at the current view', async () => {
		const argentina = (await loadGeometry()).find((g) => g.name === 'Argentina')!;
		expect(flyTo(view, { country: argentina, zoom: 2.6 }, 0).rotation).toEqual(view.rotation);
	});

	it('never reverts the live view size', async () => {
		const argentina = (await loadGeometry()).find((g) => g.name === 'Argentina')!;
		const frame = flyTo(view, { country: argentina, zoom: 2.6 }, 0.5);
		expect('width' in frame).toBe(false);
		expect('height' in frame).toBe(false);
	});

	it('takes the short way around the globe', async () => {
		const chile = (await loadGeometry()).find((g) => g.name === 'Chile')!;
		const from: View = { ...view, rotation: { lambda: 170, phi: 0 } };
		const mid = flyTo(from, { country: chile, zoom: 2.6 }, 0.5);
		expect(Math.abs(mid.rotation.lambda)).toBeLessThan(180);
		expect(Number.isFinite(mid.rotation.lambda)).toBe(true);
	});

	it('finishes in under half a second', () => {
		expect(FLIGHT_MS).toBeLessThanOrEqual(500);
	});
});
