import type { PrintTestApi } from './lib/test-hook';


declare global {
	interface Window {
		/** Present only under `?test=1` or vitest; see `lib/test-hook.ts`. */
		__print?: PrintTestApi;
	}
}

export {};
