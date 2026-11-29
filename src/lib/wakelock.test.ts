import { afterEach, describe, expect, it, vi } from 'vitest';
import { keepAwake } from './wakelock';

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('wake lock', () => {
	it('is a no-op where the API does not exist', () => {
		expect(() => {
			const release = keepAwake();
			release();
		}).not.toThrow();
	});

	it('asks for a screen lock when supported and releases it', async () => {
		const release = vi.fn().mockResolvedValue(undefined);
		const request = vi.fn().mockResolvedValue({ release, addEventListener: vi.fn() });
		vi.stubGlobal('navigator', { wakeLock: { request } });

		const stop = keepAwake();
		await Promise.resolve();
		expect(request).toHaveBeenCalledWith('screen');

		stop();
		await Promise.resolve();
		expect(release).toHaveBeenCalled();
	});
});
