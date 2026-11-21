import { describe, expect, it } from 'vitest';
import { loadGeometry } from './geometry';
import {
	colorId,
	idColor,
	majorityId,
	pickCountry,
	SNAP_RADIUS_PX,
	snapToNearestVisible
} from './hit-test';
import { countryCentroid, type View } from './projection';

const view = (over: Partial<View> = {}): View => ({
	rotation: { lambda: 0, phi: 0 },
	zoom: 1,
	width: 390,
	height: 844,
	...over
});

const ocean = () => null;

describe('id buffer', () => {
	it('round-trips ids through colour', () => {
		for (const i of [0, 1, 7, 176]) {
			const c = idColor(i);
			const [r, g, b] = c.match(/\d+/g)!.map(Number);
			expect(colorId(r, g, b)).toBe(i);
		}
	});

	it('never encodes a reserved colour', () => {
		for (let i = 0; i < 300; i++) expect(idColor(i)).not.toBe('rgb(0,0,0)');
	});

	it('treats transparent pixels as a miss', () => {
		expect(colorId(0, 0, 0)).toBeNull();
	});

	it('outvotes an anti-aliased border pixel with its neighbours', async () => {
		const geometry = await loadGeometry();
		const russia = geometry.findIndex((g) => g.name === 'Russia');
		const china = geometry.findIndex((g) => g.name === 'China');
		const [rr, rg, rb] = idColor(russia).match(/\d+/g)!.map(Number);
		const [cr, cg, cb] = idColor(china).match(/\d+/g)!.map(Number);

		// The centre pixel is the average of two ids: it decodes to a third country.
		const blend = {
			r: Math.round((rr + cr) / 2),
			g: Math.round((rg + cg) / 2),
			b: Math.round((rb + cb) / 2)
		};

		const sample = (x: number, y: number) =>
			x === 0 && y === 0 ? blend : { r: rr, g: rg, b: rb };

		expect(majorityId(sample, 0, 0)).toBe(russia);
	});
});

describe('pickCountry', () => {
	it('selects the country the pixel buffer reports', async () => {
		const geometry = await loadGeometry();
		const index = geometry.findIndex((g) => g.name === 'Brazil');
		const [r, g, b] = idColor(index).match(/\d+/g)!.map(Number);
		const hit = pickCountry(view(), { x: 120, y: 400 }, geometry, () => ({ r, g, b }));
		expect(hit).toBe('Brazil');
	});

	it('returns null for ocean far from land', async () => {
		const geometry = await loadGeometry();
		const v = view({ rotation: { lambda: 160, phi: 0 } });
		expect(pickCountry(v, { x: 195, y: 422 }, geometry, ocean)).toBeNull();
	});

	it('snaps a near miss to a small country at 1x zoom', async () => {
		const geometry = await loadGeometry();
		const v = view({ rotation: { lambda: -10, phi: -50 } });
		const lux = geometry.find((g) => g.name === 'Luxembourg')!;
		const c = countryCentroid(v, lux);
		expect(c.visible).toBe(true);
		expect(pickCountry(v, { x: c.x, y: c.y }, geometry, ocean)).toBe('Luxembourg');
	});

	it('never snaps to a country on the far side of the globe', async () => {
		const geometry = await loadGeometry();
		const v = view({ rotation: { lambda: 160, phi: 0 } });
		const germany = geometry.find((g) => g.name === 'Germany')!;
		const hidden = countryCentroid(v, germany);
		expect(hidden.visible).toBe(false);
		expect(snapToNearestVisible(v, { x: hidden.x, y: hidden.y }, geometry)).not.toBe('Germany');
	});

	it('gives a tap target of at least 44 pixels', () => {
		expect(SNAP_RADIUS_PX * 2).toBeGreaterThanOrEqual(44);
	});

	it('finds every country at its own centre', async () => {
		const geometry = await loadGeometry();
		const v = view({ rotation: { lambda: -10, phi: -20 }, zoom: 2 });
		for (const country of geometry) {
			const centre = countryCentroid(v, country);
			if (!centre.visible) continue;
			expect(snapToNearestVisible(v, centre, geometry)).toBe(country.name);
		}
	});
});
