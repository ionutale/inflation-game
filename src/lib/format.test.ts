import { describe, expect, it } from 'vitest';
import { billions, duration, percent } from './format';

describe('format', () => {
	it('keeps small numbers exact and compacts runaway ones', () => {
		expect(percent(6.4)).toBe('6.4%');
		expect(percent(248)).toBe('248.0%');
		expect(percent(1_234_567)).toBe('1.2M%');
		expect(percent(58_098_413)).toBe('58.1M%');
		expect(percent(Number.NaN)).toBe('—');
	});

	it('compacts money and counts time in human units', () => {
		expect(billions(4.2)).toBe('$4.2B');
		expect(billions(2_000_000)).toBe('$2000.0T');
		expect(duration(90)).toBe('3 months');
		expect(duration(null)).toBe('—');
	});
});
