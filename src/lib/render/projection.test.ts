import { describe, expect, it } from 'vitest';
import { loadGeometry } from './geometry';
import { clampView, countryCentroid, projectPoint, type View } from './projection';

const view = (over: Partial<View> = {}): View => ({
	rotation: { lambda: 0, phi: 0 },
	zoom: 1,
	width: 390,
	height: 844,
	...over,
});

describe('projection', () => {
	it('puts the centre of the view at the middle of the canvas', () => {
		const p = projectPoint(view(), [0, 0]);
		expect(p.visible).toBe(true);
		expect(p.x).toBeCloseTo(195, 0);
		expect(p.y).toBeCloseTo(422, 0);
	});

	it('hides points on the far side of the sphere', () => {
		expect(projectPoint(view(), [180, 0]).visible).toBe(false);
	});

	it('clamps zoom and latitude', () => {
		expect(clampView(view({ zoom: 40 })).zoom).toBe(8);
		expect(clampView(view({ zoom: 0 })).zoom).toBe(1);
		expect(clampView(view({ rotation: { lambda: 0, phi: 120 } })).rotation.phi).toBe(85);
		expect(clampView(view({ rotation: { lambda: 0, phi: -120 } })).rotation.phi).toBe(-85);
	});

	it('keeps longitudes finite when spun many times', () => {
		const spun = clampView(view({ rotation: { lambda: 1000, phi: 0 } }));
		expect(Number.isFinite(spun.rotation.lambda)).toBe(true);
		expect(Math.abs(spun.rotation.lambda)).toBeLessThanOrEqual(180);
	});

	it('projects a known country near where it belongs', async () => {
		const geometry = (await loadGeometry()).find((g) => g.name === 'Brazil')!;
		const c = countryCentroid(view({ rotation: { lambda: 50, phi: -10 } }), geometry);
		expect(c.x).toBeGreaterThan(150);
		expect(c.x).toBeLessThan(250);
		expect(c.y).toBeGreaterThan(350);
		expect(c.y).toBeLessThan(520);
	});

	it('reports a country on the far side as not visible', async () => {
		const geometry = (await loadGeometry()).find((g) => g.name === 'Australia')!;
		const c = countryCentroid(view({ rotation: { lambda: 0, phi: 0 } }), geometry);
		expect(c.visible).toBe(false);
	});
});
