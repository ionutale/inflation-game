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
	projectCountry: (name: string) => { x: number; y: number; visible: boolean };
}

type TestWindow = Window & { __print?: PrintTestApi };

/**
 * The browser-side handle Playwright uses to drive the globe. Absent from a
 * normal production load; present under `?test=1` and under vitest.
 */
export function installTestHook(api: PrintTestApi): void {
	if (typeof window === 'undefined') return;
	const requested = typeof location !== 'undefined' && location.search.includes('test=1');
	if (!requested && import.meta.env.MODE !== 'test') return;
	(window as TestWindow).__print = api;
}
