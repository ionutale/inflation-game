interface WakeLockSentinelLike {
	release: () => Promise<void>;
	addEventListener: (type: 'release', listener: () => void) => void;
}

/**
 * Asks the platform to keep the screen on while a run is in progress.
 * Returns a release function; a no-op where the API is missing (iOS before 16.4,
 * or an insecure context), because a sleeping phone must never break the game.
 */
export function keepAwake(): () => void {
	const api = (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> } })
		.wakeLock;
	if (!api) return () => {};

	let sentinel: WakeLockSentinelLike | null = null;
	let released = false;

	const acquire = () => {
		if (released || document.visibilityState !== 'visible') return;
		void api
			.request('screen')
			.then((lock) => {
				sentinel = lock;
				// The platform drops the lock when the page hides; re-take it on return.
				lock.addEventListener('release', () => {
					sentinel = null;
					acquire();
				});
			})
			.catch(() => {});
	};

	acquire();

	const onVisible = () => {
		if (document.visibilityState === 'visible' && !sentinel) acquire();
	};
	document.addEventListener('visibilitychange', onVisible);

	return () => {
		released = true;
		document.removeEventListener('visibilitychange', onVisible);
		void sentinel?.release().catch(() => {});
		sentinel = null;
	};
}
