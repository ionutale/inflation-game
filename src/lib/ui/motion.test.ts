import { afterEach, describe, expect, it, vi } from 'vitest';
import { countUp, motionAllowed, motionTime } from './motion';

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

describe('motionTime', () => {
	afterEach(() => {
		document.documentElement.classList.remove('no-motion');
		vi.unstubAllGlobals();
	});

	it('keeps the intended duration when motion is allowed', () => {
		vi.stubGlobal('matchMedia', () => ({ matches: false }));
		expect(motionTime(240)).toBe(240);
	});

	it('collapses to zero when motion is off, so Svelte resolves instantly', () => {
		document.documentElement.classList.add('no-motion');
		expect(motionTime(240)).toBe(0);
	});
});

describe('countUp', () => {
	afterEach(() => {
		document.documentElement.classList.remove('no-motion');
		vi.unstubAllGlobals();
	});

	it('writes the real value on first paint', () => {
		const node = document.createElement('b');
		const action = countUp(node, { value: 4200, format: (n) => `$${n}` });
		expect(node.textContent).toBe('$4200');
		action.destroy();
	});

	it('jumps straight to the final value when motion is off', () => {
		document.documentElement.classList.add('no-motion');
		const node = document.createElement('b');
		const action = countUp(node, { value: 1, format: (n) => `${n}` });
		action.update({ value: 9, format: (n) => `${n}` });
		expect(node.textContent).toBe('9');
		action.destroy();
	});

	it('does not animate when the value has not changed', () => {
		vi.stubGlobal('matchMedia', () => ({ matches: false }));
		const node = document.createElement('b');
		const action = countUp(node, { value: 7, format: (n) => `${n}` });
		action.update({ value: 7, format: (n) => `${n}` });
		expect(node.textContent).toBe('7');
		action.destroy();
	});
});
