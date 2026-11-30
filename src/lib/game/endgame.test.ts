import { describe, expect, it } from 'vitest';
import { RESERVE_ISSUERS, TIER_ONE, updateEndgame } from './endgame';
import { createEmptyWorld } from './world';

const world = () => createEmptyWorld(7);

describe('endgame', () => {
	it('starts the Pact when credibility is gone and the world is still solvent', () => {
		const state = { ...world(), credibility: 0 };
		const after = updateEndgame(state);
		expect(after.pactDays).toBeGreaterThan(0);
	});

	it('still signs the Pact when the damage is done through abandoned currencies', () => {
		const state = { ...world(), credibility: 0 };
		for (const id of TIER_ONE.slice(0, 7)) state.lost[id] = true;
		const after = updateEndgame(state);
		// Seven currencies are gone, but seven governments remain to sign: the
		// Pact is exactly the threat the player has to beat, not a free win.
		expect(after.pactDays).toBeGreaterThan(0);
	});

	it('resets the countdown when too few Tier 1 countries are left to sign', () => {
		const state = { ...world(), credibility: 0, pactDays: 10 };
		// Seven in crisis leaves five potential signatories, below the six needed.
		for (const id of TIER_ONE.slice(0, 7)) state.countries[id].phase = 'run';
		expect(updateEndgame(state).pactDays).toBeNull();

		// One fewer in crisis and the Pact is on again.
		const nearly = { ...world(), credibility: 0, pactDays: 10 };
		for (const id of TIER_ONE.slice(0, 6)) nearly.countries[id].phase = 'run';
		expect(updateEndgame(nearly).pactDays).toBe(9);
	});

	it('loses when the countdown runs out', () => {
		const state = { ...world(), credibility: 0, pactDays: 1 };
		expect(updateEndgame(state).outcome).toBe('lose');
	});

	it('sets every solvent country adrift when the last reserve issuer falls', () => {
		const state = world();
		for (const id of RESERVE_ISSUERS) state.countries[id].phase = 'fallen';
		const after = updateEndgame(state);
		expect(after.countries['Brazil'].externalPressure).toBeGreaterThanOrEqual(1);
	});

	it('stalls instead of resolving when the player never acts', () => {
		const idle = { ...world(), day: 401, lastActionDay: 0 };
		expect(updateEndgame(idle).outcome).toBe('stagnant');

		const acted = { ...world(), day: 401, lastActionDay: 12 };
		expect(updateEndgame(acted).outcome).toBeNull();
	});

	it('wins when no country has a living currency left', () => {
		const state = world();
		for (const country of Object.values(state.countries)) country.phase = 'fallen';
		expect(updateEndgame(state).outcome).toBe('win');

		// A dollarized country has no currency to inflate: dead money counts as
		// bankrupt, which is what makes the win reachable at all.
		const mixed = world();
		for (const country of Object.values(mixed.countries)) country.phase = 'fallen';
		mixed.lost['Argentina'] = true;
		expect(updateEndgame(mixed).outcome).toBe('win');

		// One solvent currency left and the world is not bankrupt yet.
		const alive = world();
		for (const country of Object.values(alive.countries)) country.phase = 'fallen';
		alive.countries['Brazil'].phase = 'warming';
		expect(updateEndgame(alive).outcome).toBeNull();
	});
});
