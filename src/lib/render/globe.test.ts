import { describe, expect, it } from 'vitest';
import { createGlobe } from './globe';

describe('globe', () => {
	it('keeps the canvas backing store aligned with dpr on resize', () => {
		const canvas = document.createElement('canvas');
		const globe = createGlobe({ canvas, geometry: [] });
		globe.resize(390, 844, 3);
		expect(canvas.width).toBe(1170);
		expect(canvas.height).toBe(2532);
		globe.resize(390, 844, 3);
		expect(canvas.width).toBe(1170);
	});
});
