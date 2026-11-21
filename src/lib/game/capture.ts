import type { CaptureLevel, CountryId, WorldState } from './types';

export const CAPTURE_COST: Record<CaptureLevel, { money: number; capture: number }> = {
	governor: { money: 2, capture: 0.25 },
	statistics: { money: 4, capture: 0.4 },
	auditor: { money: 6, capture: 0.35 }
};

/** A country can only be captured while it still exists as a country. */
export function canCapture(state: WorldState, country: CountryId, level: CaptureLevel): boolean {
	const target = state.countries[country];
	const cost = CAPTURE_COST[level];
	if (!target || !cost) return false;
	if (target.phase === 'default' || target.phase === 'fallen') return false;
	if (state.lost[country]) return false;
	if (cost.money > state.money) return false;
	return target.capture + cost.capture <= 1.0001;
}
