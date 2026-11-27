import { describe, expect, it } from 'vitest';
import { nextSheet } from './sheet';

describe('sheet', () => {
	it('grows when dragged up and shrinks when dragged down', () => {
		expect(nextSheet('peek', -80)).toBe('half');
		expect(nextSheet('half', -80)).toBe('full');
		expect(nextSheet('full', 80)).toBe('half');
		expect(nextSheet('half', 80)).toBe('peek');
	});

	it('cannot go past either end', () => {
		expect(nextSheet('full', -200)).toBe('full');
		expect(nextSheet('peek', 200)).toBe('peek');
	});

	it('treats a tap as a step up, wrapping back to peek', () => {
		expect(nextSheet('peek', 0)).toBe('half');
		expect(nextSheet('half', 3)).toBe('full');
		expect(nextSheet('full', 0)).toBe('peek');
	});
});
