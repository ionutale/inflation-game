import '@testing-library/jest-dom/vitest';

class MemoryStorage implements Storage {
	private readonly map = new Map<string, string>();
	get length() {
		return this.map.size;
	}
	clear() {
		this.map.clear();
	}
	getItem(key: string) {
		return this.map.get(key) ?? null;
	}
	key(index: number) {
		return [...this.map.keys()][index] ?? null;
	}
	removeItem(key: string) {
		this.map.delete(key);
	}
	setItem(key: string, value: string) {
		this.map.set(key, value);
	}
}

if (typeof window !== 'undefined' && !window.localStorage) {
	const storage = new MemoryStorage();
	Object.defineProperty(window, 'localStorage', { value: storage, configurable: true });
	Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
}

// Svelte 5 runs transitions on the Web Animations API, which jsdom lacks.
// Resolve each animation on the next microtask so components mount and unmount
// fully in tests instead of throwing.
if (typeof Element !== 'undefined' && !Element.prototype.animate) {
	Element.prototype.animate = function animate() {
		const animation = {
			onfinish: null as (() => void) | null,
			playState: 'running',
			currentTime: 0,
			effect: null as AnimationEffect | null,
			cancel() {
				animation.playState = 'idle';
			},
			finish() {
				animation.playState = 'finished';
				animation.onfinish?.();
			},
			pause() {},
			play() {}
		};
		queueMicrotask(() => {
			if (animation.playState === 'running') animation.finish();
		});
		return animation as unknown as Animation;
	} as Element['animate'];
}
