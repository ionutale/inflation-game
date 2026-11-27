import type { WorldState } from './game/types';

export const SAVE_KEY = 'inflation-game.save.v1';
const VERSION = 1;

interface Blob {
	version: number;
	world: WorldState;
}

/** `localStorage` can be missing, blocked, or full; nothing here may throw. */
function storage(): Storage | null {
	try {
		return typeof localStorage === 'undefined' ? null : localStorage;
	} catch {
		return null;
	}
}

export function saveWorld(state: WorldState): boolean {
	const store = storage();
	if (!store) return false;
	try {
		const blob: Blob = { version: VERSION, world: state };
		store.setItem(SAVE_KEY, JSON.stringify(blob));
		return true;
	} catch {
		return false;
	}
}

export function loadWorld(): WorldState | null {
	const store = storage();
	if (!store) return null;
	try {
		const raw = store.getItem(SAVE_KEY);
		if (!raw) return null;
		const blob = JSON.parse(raw) as Partial<Blob>;
		if (blob.version !== VERSION || !blob.world) return null;
		if (typeof blob.world.day !== 'number' || !blob.world.countries) return null;
		return blob.world;
	} catch {
		return null;
	}
}

export function clearWorld(): void {
	const store = storage();
	if (!store) return;
	try {
		store.removeItem(SAVE_KEY);
	} catch {
		// No save is the intended end state either way.
	}
}
