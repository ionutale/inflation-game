import { afterEach, describe, expect, it, vi } from 'vitest';
import { motionAllowed } from './motion';

describe('motionAllowed', () => {
	afterEach(() => {
		document.documentElement.classList.remove('no-motion');
		vi.unstubAllGlobals();
	});

	it('allows motion by default', () => {
		vi.stubGlobal('matchMedia', () => ({ matches: false }));
		expect(motionAllowed()).toBe(true);
	});

	it('refuses when the player turned motion off', () => {
		document.documentElement.classList.add('no-motion');
		expect(motionAllowed()).toBe(false);
	});

	it('refuses when the operating system asks for reduced motion', () => {
		vi.stubGlobal('matchMedia', () => ({ matches: true }));
		expect(motionAllowed()).toBe(false);
	});
});
