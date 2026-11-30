/**
 * The one place that decides whether the game is allowed to move.
 *
 * `html.no-motion` is the player's own switch (Settings → Motion); the media
 * query is the operating system's. CSS handles both on its own — this exists
 * for the handful of effects that run in JavaScript.
 */
export function motionAllowed(): boolean {
	if (typeof document === 'undefined') return false;
	if (document.documentElement.classList.contains('no-motion')) return false;
	return !(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
}
