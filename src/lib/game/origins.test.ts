import { describe, expect, it } from 'vitest';
import { difficultyOf, ORIGINS, startWorld } from './origins';
import { worldFromContent } from './world';
import { policyFor } from './macro';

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

	it('carries openness into the world it builds', () => {
		const world = worldFromContent({ seed: 7, links, openness: { Argentina: 0.7 } });
		expect(world.openness['Argentina']).toBeCloseTo(0.7, 6);
	});

	it('seeds beliefs and the rate from the opening crisis', () => {
		const world = make('stimulus', 'Switzerland');
		for (const country of Object.values(world.countries)) {
			expect(country.expectedInflation, country.id).toBeCloseTo(country.perceivedInflation, 6);
			expect(country.policyRate, country.id).toBeCloseTo(
				policyFor(country.expectedInflation, country.cbIndependence),
				6
			);
		}
		const emerging = make('emerging', 'Argentina');
		expect(emerging.countries['Chile'].expectedInflation).toBeCloseTo(
			emerging.countries['Chile'].perceivedInflation,
			6
		);
	});

	it('gives hard-currency starts the regime they really have', () => {
		const germany = make('stimulus', 'Germany');
		expect(germany.countries['Germany'].fxRegime).toBe('euro');
		expect(germany.countries['Germany'].fx).toBe(100);
		expect(germany.countries['Germany'].officialFx).toBe(100);
		expect(germany.countries['Germany'].dollarization).toBe(0);

		expect(make('stimulus', 'Switzerland').countries['Switzerland'].unemployment).toBeCloseTo(5.8, 1);

		const ecuador = make('stimulus', 'Ecuador');
		expect(ecuador.countries['Ecuador'].fxRegime).toBe('dollarized');
		expect(ecuador.countries['Ecuador'].dollarization).toBe(1);
	});

	it('rates a captured-institution country as an easier start than a sound one', () => {
		const world = make('emerging', 'Argentina');
		expect(difficultyOf(world, 'Argentina')).toBeLessThan(difficultyOf(world, 'Switzerland'));
		expect(ORIGINS).toHaveLength(4);
	});
});
