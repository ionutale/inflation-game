import { describe, expect, it } from 'vitest';
import { COUNTRIES } from '../game/content/countries';
import { loadGeometry } from './geometry';

describe('geometry', () => {
	it('has one geometry per country row and no Antarctica', async () => {
		const geometry = await loadGeometry();
		const names = geometry.map((g) => g.name).sort();
		expect(names).toEqual(COUNTRIES.map((c) => c.name).sort());
		expect(names).not.toContain('Antarctica');
	});

	it('produces polygons with closed rings and at least three points in lon/lat range', async () => {
		for (const country of await loadGeometry()) {
			expect(country.polygons.length).toBeGreaterThan(0);
			for (const polygon of country.polygons) {
				expect(polygon.length).toBeGreaterThan(0);
				for (const ring of polygon) {
					expect(ring.length).toBeGreaterThanOrEqual(3);
					expect(ring[0]).toEqual(ring[ring.length - 1]);
					for (const [lon, lat] of ring) {
						expect(lon).toBeGreaterThanOrEqual(-180);
						expect(lon).toBeLessThanOrEqual(180);
						expect(lat).toBeGreaterThanOrEqual(-90);
						expect(lat).toBeLessThanOrEqual(90);
					}
				}
			}
		}
	});

	it('keeps enclave holes, so Lesotho is not painted over by South Africa', async () => {
		const geometry = await loadGeometry();
		const southAfrica = geometry.find((g) => g.name === 'South Africa')!;
		const lesotho = geometry.find((g) => g.name === 'Lesotho')!;
		expect(southAfrica.polygons).toHaveLength(1);
		expect(southAfrica.polygons[0]).toHaveLength(2);
		expect(lesotho.polygons).toHaveLength(1);
		expect(lesotho.polygons[0]).toHaveLength(1);
	});
});
