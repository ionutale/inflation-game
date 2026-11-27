const ONBOARDED_KEY = 'inflation-game.onboarded';

function storage(): Storage | null {
	try {
		return typeof localStorage === 'undefined' ? null : localStorage;
	} catch {
		return null;
	}
}

export function hasOnboarded(): boolean {
	return storage()?.getItem(ONBOARDED_KEY) === '1';
}

export function markOnboarded(): void {
	try {
		storage()?.setItem(ONBOARDED_KEY, '1');
	} catch {
		// A missing flag only means the tour plays again.
	}
}
