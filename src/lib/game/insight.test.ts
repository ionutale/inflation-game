import { describe, expect, it } from 'vitest';
import { insightForTransition } from './insight';

describe('insight', () => {
	it('pays for each threshold crossed and nothing for staying put', () => {
		expect(insightForTransition('calm', 'warming')).toBe(0);
		expect(insightForTransition('warming', 'acute')).toBe(3);
		expect(insightForTransition('acute', 'run')).toBe(5);
		expect(insightForTransition('run', 'default')).toBe(8);
		expect(insightForTransition('calm', 'calm')).toBe(0);
	});
});
