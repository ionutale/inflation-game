import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULTS, loadSettings, saveSettings } from './settings';

describe('settings', () => {
	beforeEach(() => localStorage.clear());

	it('defaults when nothing is stored', () => {
		expect(loadSettings()).toEqual(DEFAULTS);
	});

	it('round-trips and clamps the volume', () => {
		saveSettings({ ...DEFAULTS, volume: 3, sound: false });
		const loaded = loadSettings();
		expect(loaded.volume).toBe(1);
		expect(loaded.sound).toBe(false);
	});

	it('survives corruption', () => {
		localStorage.setItem('inflation-game.settings.v1', 'not json');
		expect(loadSettings()).toEqual(DEFAULTS);
	});
});
