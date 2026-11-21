/**
 * The simulation's only source of randomness. It is a cursor carried inside
 * `WorldState`, so a save file plus a command list reproduces a whole run.
 */
export interface RngState {
	s: number;
}

/** mulberry32: 32 bits of state, uniform in [0, 1). Mutates `state`. */
export function nextFloat(state: RngState): number {
	state.s = (state.s + 0x6d2b79f5) | 0;
	let t = state.s;
	t = Math.imul(t ^ (t >>> 15), t | 1);
	t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nextRange(state: RngState, min: number, max: number): number {
	return min + nextFloat(state) * (max - min);
}

/** FNV-1a over the string. Stable across runs and platforms. */
function hash(text: string): number {
	let h = 2166136261 >>> 0;
	for (let i = 0; i < text.length; i++) {
		h ^= text.charCodeAt(i);
		h = Math.imul(h, 16777619);
	}
	return h >>> 0;
}

/**
 * A stable value in [0, 1) for a (seed, key) pair, for per-country variation
 * that must never advance the world's RNG cursor.
 */
export function uniformFrom(seed: number, key: string): number {
	const state: RngState = { s: (hash(key) ^ Math.imul(seed | 0, 2654435761)) | 0 };
	return nextFloat(state);
}
