import type { CountryPhase } from './types';

/** Insight paid for each threshold a country crosses. */
export const INSIGHT_FOR: Partial<Record<CountryPhase, number>> = {
	warming: 0,
	acute: 3,
	run: 5,
	default: 8,
	fallen: 4
};

/** Insight for a phase change; zero when nothing was crossed. */
export function insightForTransition(before: CountryPhase, after: CountryPhase): number {
	if (before === after) return 0;
	return INSIGHT_FOR[after] ?? 0;
}
