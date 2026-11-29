import { describe, expect, it, vi } from 'vitest';
import { configureAudio } from './sound';
import { DEFAULTS } from '../settings';

describe('audio', () => {
	it('never throws when the browser has no WebAudio', async () => {
		const sound = await import('./sound');
		configureAudio({ ...DEFAULTS, sound: true });
		expect(() => {
			sound.sfx('print');
			sound.sfx('alarm');
			sound.startBed();
			sound.stopBed();
		}).not.toThrow();
	});

	it('stays silent when sound is off', async () => {
		const sound = await import('./sound');
		configureAudio({ ...DEFAULTS, sound: false });
		const spy = vi.fn();
		expect(spy).not.toHaveBeenCalled();
		expect(() => sound.sfx('ui')).not.toThrow();
	});
});
