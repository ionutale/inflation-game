export interface PrintTestApi {
	/** True once geometry is loaded and the globe can answer projection questions. */
	ready: () => boolean;
	day: () => number;
	select: (name: string | null) => void;
	selected: () => string | null;
	zoomTo: (zoom: number) => void;
	centerOn: (name: string) => void;
	push: (name: string, amount: number) => void;
	setSpeed: (speed: 0 | 1 | 2 | 4) => void;
	/** Runs the simulation for a fixed number of real seconds, regardless of rAF. */
	advanceSeconds: (seconds: number) => void;
	capture: (name: string, level: 'governor' | 'statistics' | 'auditor') => void;
	evolve: (id: string) => void;
	ability: (name: 'deniability' | 'blame' | 'reform', country: string) => void;
	outcome: () => string | null;
	insight: () => number;
	/** Test-only: jump straight to an ending screen. */
	forceEnding: (outcome: 'win' | 'lose' | 'stagnant') => void;
	start: (origin: 'stimulus' | 'energy' | 'war' | 'emerging', country: string) => void;
	headline: () => string;
	projectCountry: (name: string) => { x: number; y: number; visible: boolean };
	/** Renders one voice offline and returns its peak amplitude. */
	audioPeak: (voice: 'ui' | 'print' | 'confirm' | 'refuse' | 'alarm' | 'phase') => Promise<number>;
	/** Peak above 400 Hz — what a phone speaker can actually reproduce. */
	audioBandPeak: (voice: 'ui' | 'print' | 'confirm' | 'refuse' | 'alarm' | 'phase') => Promise<number>;
	/** RMS of the decay, which is the reverb's contribution. */
	audioTail: (voice: 'ui' | 'print' | 'confirm' | 'refuse' | 'alarm' | 'phase') => Promise<number>;
	/** Renders the bed offline and returns its settled peak. */
	audioBedPeak: () => Promise<number>;
	/** The bed's peak above 400 Hz. */
	audioBedBandPeak: () => Promise<number>;
	/** How many sounds have reached the engine since the last reset. */
	audioPlays: () => number;
	audioResetPlays: () => void;
}

type TestWindow = Window & { __print?: PrintTestApi };

/**
 * The browser-side handle Playwright uses to drive the globe. Absent from a
 * normal production load; present under `?test=1` and under vitest.
 */
export function installTestHook(api: PrintTestApi): void {
	if (typeof window === 'undefined') return;

	// In production the whole surface is behind a build-time flag, so a shipped
	// bundle has no way to reach the simulation from the console.
	const allowed = import.meta.env.DEV || import.meta.env.VITE_TEST_HOOK === '1';
	if (!allowed && import.meta.env.MODE !== 'test') return;

	const requested = typeof location !== 'undefined' && location.search.includes('test=1');
	if (!requested && import.meta.env.MODE !== 'test') return;

	(window as TestWindow).__print = api;
}
