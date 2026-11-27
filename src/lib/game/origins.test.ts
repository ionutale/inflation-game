import { describe, expect, it } from 'vitest';
import { difficultyOf, ORIGINS, startWorld } from './origins';
import { worldFromContent } from './world';

const links = {};
const make = (origin: 'stimulus' | 'energy' | 'war' | 'emerging', country = 'Argentina') =>
	startWorld({ seed: 7, links, origin, country });

describe('origins', () => {
	it('gives every origin its own fingerprint', () => {
		const plain = worldFromContent({ seed: 7, links });
		expect(make('stimulus').money).toBeGreaterThan(plain.money);
		expect(make('war').credibility).toBeLessThan(plain.credibility);
		const energyDebt = Object.values(make('energy').countries)[0].debtToGdp;
		const plainDebt = Object.values(plain.countries)[0].debtToGdp;
		expect(energyDebt).toBeGreaterThan(plainDebt);
		const emerging = make('emerging');
		expect(emerging.countries['Chile'].cbIndependence).toBeLessThan(
			plain.countries['Chile'].cbIndependence
		);
	});

	it('puts the chosen country on the front foot and leaves the rest alone', () => {
		const chosen = make('stimulus', 'Switzerland');
		expect(chosen.countries['Switzerland'].trueInflation).toBeGreaterThanOrEqual(40);
		expect(chosen.countries['Switzerland'].phase).toBe('acute');
		const plain = worldFromContent({ seed: 7, links });
		expect(chosen.countries['Japan'].trueInflation).toBeCloseTo(plain.countries['Japan'].trueInflation, 6);
	});

	it('rates a captured-institution country as an easier start than a sound one', () => {
		const world = make('emerging', 'Argentina');
		expect(difficultyOf(world, 'Argentina')).toBeLessThan(difficultyOf(world, 'Switzerland'));
		expect(ORIGINS).toHaveLength(4);
	});
});
