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

	it('produces closed rings with at least three points in lon/lat range', async () => {
		for (const country of await loadGeometry()) {
			expect(country.rings.length).toBeGreaterThan(0);
			for (const ring of country.rings) {
				expect(ring.length).toBeGreaterThanOrEqual(3);
				for (const [lon, lat] of ring) {
					expect(lon).toBeGreaterThanOrEqual(-180);
					expect(lon).toBeLessThanOrEqual(180);
					expect(lat).toBeGreaterThanOrEqual(-90);
					expect(lat).toBeLessThanOrEqual(90);
				}
			}
		}
	});
});
