export interface Settings {
	sound: boolean;
	music: boolean;
	volume: number;
	haptics: boolean;
	motion: boolean;
}

const KEY = 'inflation-game.settings.v1';

export const DEFAULTS: Settings = { sound: true, music: true, volume: 0.6, haptics: true, motion: true };

function storage(): Storage | null {
	try {
		return typeof localStorage === 'undefined' ? null : localStorage;
	} catch {
		return null;
	}
}

function clampVolume(value: unknown): number {
	const n = typeof value === 'number' ? value : DEFAULTS.volume;
	return Math.min(1, Math.max(0, Number.isFinite(n) ? n : DEFAULTS.volume));
}

export function loadSettings(): Settings {
	const store = storage();
	if (!store) return { ...DEFAULTS };
	try {
		const raw = store.getItem(KEY);
		if (!raw) return { ...DEFAULTS };
		const parsed = JSON.parse(raw) as Partial<Settings>;
		return {
			sound: parsed.sound !== false,
			music: parsed.music !== false,
			volume: clampVolume(parsed.volume),
			haptics: parsed.haptics !== false,
			motion: parsed.motion !== false
		};
	} catch {
		return { ...DEFAULTS };
	}
}

export function saveSettings(settings: Settings): void {
	const store = storage();
	if (!store) return;
	try {
		store.setItem(KEY, JSON.stringify({ ...settings, volume: clampVolume(settings.volume) }));
	} catch {
		// Losing a preference is acceptable; losing the game is not.
	}
}
