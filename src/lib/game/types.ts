import type { RngState } from './rng';

export type CountryId = string;

export type CountryPhase = 'calm' | 'warming' | 'acute' | 'run' | 'default' | 'fallen';

/** What a country can do with its own money. */
export type FxRegime = 'float' | 'peg' | 'euro' | 'dollarized';

export interface CountryState {
	id: CountryId;
	phase: CountryPhase;
	/** Annualised percent, what is actually happening to prices. */
	trueInflation: number;
	/** Annualised percent, what the world is told is happening. */
	perceivedInflation: number;
	/** 0..1 — how much of a pay rise is written into contracts and pensions. */
	wageIndexation: number;
	/** 0..1 — how much of the truth the state can hide. */
	capture: number;
	/** 0..1 — how close the currency is to a run. */
	currencyPressure: number;
	/** Months of imports. */
	reserves: number;
	debtToGdp: number;
	fiscalRoom: number;
	cbIndependence: number;
	pressFreedom: number;
	corruption: number;
	unrest: number;
	/** Days until default at the current rate, or null when there is no rate. */
	collapseInDays: number | null;
	/** Share of world output, 0..1. */
	gdpWeight: number;
	/** Days spent in the current phase. */
	daysInPhase: number;
	/** Pressure imported from neighbours in a currency run, 0..1. */
	externalPressure: number;
	/** Market exchange-rate index: 100 at world creation, higher is weaker. */
	fx: number;
	/** The rate the state reports and uses for official imports. */
	officialFx: number;
	/** 0..1 share of the economy priced in foreign money. */
	dollarization: number;
	/** Last day's annualised market depreciation, for the dossier. */
	depreciation: number;
	/** Percentage points of a one-off devaluation still to reach prices. */
	devaluation: number;
	/** Annualised percent that wages and prices expect. */
	expectedInflation: number;
	/** Annualised percent the central bank charges. */
	policyRate: number;
	/** Percent of potential output; negative is slack. */
	outputGap: number;
	/** Percent of the labour force out of work. */
	unemployment: number;
	/** What this country can do with its own money. */
	fxRegime: FxRegime;
	/** Capital controls are on: this country's trade links are halved. */
	controls: boolean;
	/** Day until which the IMF is watching this country, so it is not rescued twice. */
	imfUntil: number;
	/** Day until which the player's printing is still working through this economy. */
	pushedUntil: number;
	/** Inflation still to arrive from money already printed, in points. */
	pushBacklog: number;
	/** Day before which this country will not absorb another round. */
	pushCooldownUntil: number;
}

export interface PushCommand {
	day: number;
	kind: 'push';
	country: CountryId;
	/** Billions, charged to the treasury. */
	amount: number;
}

export type CaptureLevel = 'governor' | 'statistics' | 'auditor';

export type AbilityName = 'deniability' | 'blame' | 'reform';

export type Command =
	| PushCommand
	| { day: number; kind: 'capture'; country: CountryId; level: CaptureLevel }
	| { day: number; kind: 'evolve'; node: string }
	| { day: number; kind: 'ability'; ability: AbilityName; country: CountryId };

export type Outcome = null | 'win' | 'lose' | 'stagnant';

export interface WorldEvent {
	day: number;
	kind: 'phase' | 'default' | 'fall';
	country: CountryId;
	note: string;
}

export interface WorldState {
	seed: number;
	day: number;
	insight: number;
	/** Currency is dead in this country; it will never be yours or theirs again. */
	lost: Record<CountryId, boolean>;
	evolutions: string[];
	/** Objectives whose reward has already been collected. */
	claimed: string[];
	/** What the player actually did, for the end-of-run report. */
	stats: { pushes: number; captures: number; abilities: number };
	/** Days left on the Pact, or null when no pact is forming. */
	pactDays: number | null;
	outcome: Outcome;
	/** Perceived inflation is frozen until this day. */
	deniabilityUntil: number;
	/** Day of the player's last money-moving action, for the stagnation ending. */
	lastActionDay: number;
	/** Treasury, in billions. */
	money: number;
	/** 0..100. The world's belief that prices are under control. */
	credibility: number;
	/** The shared euro index, 100 at creation. */
	euroFx: number;
	/** Every reserve issuer is in crisis: there is nowhere left to run. */
	lastAnchor: boolean;
	/** Each country's pre-normalisation import weight, max-normalised to 0..1. */
	openness: Record<CountryId, number>;
	countries: Record<CountryId, CountryState>;
	events: WorldEvent[];
	rng: RngState;
}
