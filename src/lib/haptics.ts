import { loadSettings } from './settings';

/** A short buzz, if the player allows it and the browser can do it. */
export function buzz(pattern: number | number[] = 10): void {
	try {
		if (!loadSettings().haptics) return;
		navigator.vibrate?.(pattern);
	} catch {
		// Haptics are a bonus, never a requirement.
	}
}
