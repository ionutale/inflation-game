import { describe, expect, it, vi } from 'vitest';
import { configureAudio, renderBedPeak, renderPeak } from './sound';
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

	it('measures nothing where offline audio is missing', async () => {
		await expect(renderPeak('ui')).resolves.toBe(0);
		await expect(renderBedPeak()).resolves.toBe(0);
	});

	it('does not even create a context when sound is off', async () => {
		const sound = await import('./sound');
		const created: number[] = [];
		vi.stubGlobal(
			'AudioContext',
			class {
				constructor() {
					created.push(1);
				}
			}
		);
		configureAudio({ ...DEFAULTS, sound: false });
		expect(() => sound.sfx('ui')).not.toThrow();
		expect(created).toHaveLength(0);
		vi.unstubAllGlobals();
		configureAudio({ ...DEFAULTS });
	});
});
