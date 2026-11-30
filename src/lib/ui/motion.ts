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

/**
 * Svelte transitions are JavaScript, so the `no-motion` CSS rule cannot stop
 * them. A zero duration makes Svelte resolve the transition immediately.
 */
export function motionTime(ms: number): number {
	return motionAllowed() ? ms : 0;
}

export interface CountUpParams {
	value: number;
	format: (value: number) => string;
	duration?: number;
}

/**
 * A Svelte action for numbers that matter: write the value instantly on first
 * paint (the number is never briefly a lie), then tween between values when it
 * changes. Respects the motion switch.
 */
export function countUp(node: HTMLElement, params: CountUpParams) {
	let shown = params.value;
	let frame = 0;
	node.textContent = params.format(params.value);

	function stop(): void {
		if (frame) cancelAnimationFrame(frame);
		frame = 0;
	}

	function update(next: CountUpParams): void {
		const from = shown;
		const to = next.value;
		const duration = next.duration ?? 200;

		if (!motionAllowed() || duration <= 0 || Math.abs(to - from) < 1e-9) {
			stop();
			shown = to;
			node.textContent = next.format(to);
			return;
		}

		stop();
		const started = performance.now();
		const step = (now: number) => {
			const progress = Math.min(1, (now - started) / duration);
			const eased = 1 - Math.pow(1 - progress, 3);
			const value = from + (to - from) * eased;
			shown = value;
			node.textContent = next.format(value);
			if (progress < 1) {
				frame = requestAnimationFrame(step);
			} else {
				frame = 0;
				shown = to;
				node.textContent = next.format(to);
			}
		};
		frame = requestAnimationFrame(step);
	}

	return { update, destroy: stop };
}
