import type { WorldState } from './game/types';
import { policyFor } from './game/macro';
import { regimeOf } from './game/content/fx';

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
		return normalise(blob.world);
	} catch {
		return null;
	}
}

/** Old saves predate the currency; fill what is missing without reordering keys. */
function normalise(world: WorldState): WorldState {
	if (typeof world.euroFx !== 'number') world.euroFx = 100;
	if (typeof world.lastAnchor !== 'boolean') world.lastAnchor = false;
	if (!world.openness) world.openness = {};
	for (const country of Object.values(world.countries)) {
		if (typeof country.fx !== 'number') country.fx = 100;
		if (typeof country.officialFx !== 'number') country.officialFx = country.fx;
		if (typeof country.dollarization !== 'number') country.dollarization = 0;
		if (typeof country.depreciation !== 'number') country.depreciation = 0;
		if (typeof country.devaluation !== 'number') country.devaluation = 0;
		if (!Number.isFinite(country.expectedInflation)) {
			country.expectedInflation = Number.isFinite(country.trueInflation) ? country.trueInflation : 0;
		}
		if (!Number.isFinite(country.policyRate)) {
			country.policyRate = policyFor(country.expectedInflation, country.cbIndependence);
		}
		if (!Number.isFinite(country.outputGap)) country.outputGap = 0;
		if (!Number.isFinite(country.unemployment)) {
			const inflation = Number.isFinite(country.trueInflation) ? country.trueInflation : 0;
			country.unemployment = Math.min(25, Math.max(5, 5 + inflation / 50));
		}
		if (!country.fxRegime) country.fxRegime = regimeOf(country.id);
	}
	return world;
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
