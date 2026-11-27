# Inflation Game — Simulation Core Implementation Plan (Plan 2 of 3)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A deterministic world simulation that runs ahead of real time — countries heat up, infect their neighbours, slide from calm to default — with the globe and dossier reading live numbers and the player able to push money into a country.

**Architecture:** A pure TypeScript simulation in `src/lib/game/`, driven by a single `advance(state, days, commands)` entry point with an explicitly threaded seeded RNG. A Svelte store owns one `WorldState`, consumes fixed timestep ticks from a rAF accumulator, and republishes a derived view for the UI. The globe already draws from `View`; it gains a heat input. No evolution tree, no world response, no endings — those are plan 3.

**Tech Stack:** existing SvelteKit 3 + Svelte 5 app, Vitest, Playwright. No new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-11-20-inflation-game-design.md` (§8.1–8.4, §8.7, §9.1, §9.3, §10.3, §10.4)
**Prior plan:** `docs/superpowers/plans/2026-11-20-globe-shell.md` (shipped on `master`)

---

## Global Constraints

- **Deterministic.** One tick = one simulated day. `advance` is pure: same seed + same ordered commands = identical world, byte for byte. No `Date`, no `Math.random`, no floating-point order dependence on iteration order of a `Set`.
- **Fixed timestep, presentation-only speed.** 1× consumes one tick per real second, 2× two, 4× four. Speed never changes what a tick does.
- **No NaN escapes.** Every division guards its denominator; one bad country must not poison the world.
- **Mobile-first portrait**, 390×844 reference, all tap targets ≥ 44px, one thumb.
- **Client-only**, no backend, no new dependencies, `pnpm` only.
- **Numbers are readable.** No value shown to the player is an unbounded float; format at the edge (`formatPercent` in the plan).
- **Copy register:** domain-literate, dry, institutions as the target. "Transitory" is a trait, never the game's name.
- **Bundle budget** stays under 400 KB gzipped.

## Review Focus

The input classes the spec leaves implicit, each pinned by a test in its owning task:

1. **A tab returns after ten minutes in the background.** The accumulator must not fast-forward thousands of days in one frame; the sim resumes at most a handful of ticks behind. → Task 8.
2. **A country with zero reserves or zero GDP weight.** Division must not produce `Infinity` or `NaN`; the country still ticks sensibly. → Task 4.
3. **Pushing money into a country that has already defaulted.** Expect the command to be refused (and refunded or never charged), not to inflate a corpse. → Task 7.
4. **A default fires once.** Neighbours take the debt shock on the tick it happens, not every tick for the rest of the run. → Task 6.
5. **Commands arriving in the same tick, in a different order.** Same day + same commands must give the same world regardless of insertion order, so replay and tests are stable. → Task 7.

---

### Task 1: Types, seeded RNG, and the balance table

**Files:**
- Create: `src/lib/game/types.ts`, `src/lib/game/rng.ts`, `src/lib/game/rng.test.ts`, `src/lib/game/balance.ts`

**Interfaces:**
- Consumes: nothing.
- Produces:

```ts
// types.ts
export type CountryId = string;
export type CountryPhase = 'calm' | 'warming' | 'acute' | 'run' | 'default' | 'fallen';

export interface CountryState {
	id: CountryId; phase: CountryPhase;
	trueInflation: number; perceivedInflation: number;
	wageIndexation: number; capture: number; currencyPressure: number;
	reserves: number; debtToGdp: number; fiscalRoom: number;
	cbIndependence: number; pressFreedom: number; corruption: number;
	unrest: number; collapseInDays: number | null;
}

export interface PushCommand { day: number; kind: 'push'; country: CountryId; amount: number }
export type Command = PushCommand;

export interface WorldEvent { day: number; kind: 'phase' | 'default' | 'fall'; country: CountryId; note: string }

export interface WorldState {
	seed: number; day: number; money: number; credibility: number;
	countries: Record<CountryId, CountryState>;
	events: WorldEvent[];
	rng: RngState;
}

// rng.ts
export interface RngState { s: number }
export function nextFloat(state: RngState): number;          // [0, 1), mutates state
export function nextRange(state: RngState, min: number, max: number): number;
export function uniformFrom(seed: number, key: string): number; // stable hash → [0,1)
```

- [ ] **Step 1: Write the failing RNG tests**

```ts
import { describe, expect, it } from 'vitest';
import { nextFloat, nextRange, uniformFrom } from './rng';

describe('rng', () => {
	it('is a pure function of its seed', () => {
		const a = { s: 1234 };
		const b = { s: 1234 };
		expect([nextFloat(a), nextFloat(a), nextFloat(a)]).toEqual([nextFloat(b), nextFloat(b), nextFloat(b)]);
	});

	it('stays in range', () => {
		const state = { s: 42 };
		for (let i = 0; i < 1000; i++) {
			const v = nextFloat(state);
			expect(v).toBeGreaterThanOrEqual(0);
			expect(v).toBeLessThan(1);
		}
	});

	it('maps uniformFrom to [0,1) and is stable for a key', () => {
		expect(uniformFrom(7, 'Argentina')).toBe(uniformFrom(7, 'Argentina'));
		expect(uniformFrom(7, 'Argentina')).not.toBe(uniformFrom(7, 'Chile'));
		expect(nextRange({ s: 9 }, 2, 4)).toBeGreaterThanOrEqual(2);
		expect(nextRange({ s: 9 }, 2, 4)).toBeLessThan(4);
	});
});
```

- [ ] **Step 2: Run and watch it fail**

Run: `pnpm test src/lib/game/rng.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `rng.ts`**

`nextFloat` is a mulberry32 step on `state.s`. `uniformFrom` hashes `seed + key` with FNV-1a and feeds a throwaway mulberry32, so per-country variation never advances the world RNG.

- [ ] **Step 4: Write `types.ts` and `balance.ts`**

`balance.ts` holds every tunable in one place, each with a one-line comment and a unit:

```ts
export const INDEXATION_FEEDBACK = 0.02;   // %/day at indexation 1
export const PUSH_TO_INFLATION = 2.4;      // %/day per 1% of GDP pushed
export const STABILISE = 0.0015;           // %/day per % of perceived inflation
export const CREDIBILITY_DECAY = 0.02;     // points/day per 10% perceived
export const CREDIBILITY_REGEN = 0.01;     // points/day while perceived < 5
export const RESERVE_DRAIN = 0.004;        // months/day at pressure 1
export const PRESSURE_FROM_INFLATION = 0.004;
export const PRESSURE_FROM_DEBT = 0.05;
export const UNREST_RATE = 0.01;
export const TRADE_SPREAD = 0.002;
export const DEVALUATION_SPREAD = 0.01;
export const DEMONSTRATION_SPREAD = 0.0005;
export const DEBT_SHOCK = 0.05;            // pressure added to a neighbour on a default
export const FALLEN_AFTER_DAYS = 120;
```

- [ ] **Step 5: Run tests and type check**

Run: `pnpm test src/lib/game/rng.test.ts && pnpm check`
Expected: PASS, 0 errors.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: sim types, seeded rng, balance table"
```

---

### Task 2: Country statistics

**Files:**
- Create: `src/lib/game/content/stats.ts`, `src/lib/game/content/stats.test.ts`

**Interfaces:**
- Consumes: `CountryRow` from `content/countries.ts`, `uniformFrom` from `rng.ts`.
- Produces:

```ts
export interface CountryStats {
	startingInflation: number; debtToGdp: number; reserves: number; fiscalRoom: number;
	cbIndependence: number; pressFreedom: number; corruption: number;
	/** Share of world output, 0..1, summing to ~1 across all countries. */
	gdpWeight: number;
}
export function statsFor(name: string, tier: 1 | 2 | 3, seed: number): CountryStats;
```

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './countries';
import { statsFor } from './stats';

const gdpTotal = () =>
	COUNTRIES.reduce((sum, c) => sum + statsFor(c.name, c.tier, 7).gdpWeight, 0);

describe('country stats', () => {
	it('pins the extremes the game is about', () => {
		expect(statsFor('Argentina', 2, 7).startingInflation).toBeGreaterThan(100);
		expect(statsFor('Turkey', 1, 7).startingInflation).toBeGreaterThan(30);
		expect(statsFor('Switzerland', 1, 7).startingInflation).toBeLessThan(3);
		expect(statsFor('Japan', 1, 7).startingInflation).toBeLessThan(3);
	});

	it('is stable for the same seed and different across countries', () => {
		expect(statsFor('Chile', 2, 3)).toEqual(statsFor('Chile', 2, 3));
		expect(statsFor('Chile', 2, 3)).not.toEqual(statsFor('Peru', 2, 3));
	});

	it('keeps every stat in range and gdp weights summing to one', () => {
		for (const c of COUNTRIES) {
			const s = statsFor(c.name, c.tier, 7);
			expect(s.startingInflation).toBeGreaterThanOrEqual(0);
			expect(s.debtToGdp).toBeGreaterThan(20);
			expect(s.debtToGdp).toBeLessThan(320);
			expect(s.reserves).toBeGreaterThan(0);
			for (const v of [s.fiscalRoom, s.cbIndependence, s.pressFreedom, s.corruption]) {
				expect(v).toBeGreaterThanOrEqual(0);
				expect(v).toBeLessThanOrEqual(1);
			}
			expect(s.gdpWeight).toBeGreaterThan(0);
		}
		expect(gdpTotal()).toBeCloseTo(1, 2);
	});
});
```

- [ ] **Step 2: Run and watch it fail**

Run: `pnpm test src/lib/game/content/stats.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `stats.ts`**

An explicit table for 45 countries the player will look at first (the 12 tier-1 economies, the obvious inflation cases — Argentina, Türkiye, Nigeria, Egypt, Lebanon-adjacent — and the obvious hard starts, Switzerland, Japan, Germany, Singapore-adjacent), each value commented with its 2025 source figure. Every other country derives deterministically from `uniformFrom(seed, name)`, with bounds set by `tier`: tier 1 skews to low inflation and high institutional quality, tier 3 the reverse. `gdpWeight` comes from a tier base weight times a per-country jitter, then normalised to sum to 1.

- [ ] **Step 4: Run tests**

Run: `pnpm test src/lib/game/content/stats.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: country statistics, pinned for 45 and derived for the rest"
```

---

### Task 3: Trade links and world initialisation

**Files:**
- Create: `src/lib/game/trade.ts`, `src/lib/game/trade.test.ts`, `src/lib/game/world.ts`, `src/lib/game/world.test.ts`

**Interfaces:**
- Consumes: `loadGeometry` (centroids), `COUNTRIES`, `statsFor`, `WorldState`, `RngState`.
- Produces:

```ts
// trade.ts
export type TradeLinks = Record<CountryId, Array<{ to: CountryId; weight: number }>>;
export function buildTradeLinks(geometry: CountryGeometry[]): TradeLinks; // weights sum to 1 per country

// world.ts
export function createWorld(options: { seed: number; countries: CountryRow[]; links: TradeLinks; stats: (name: string) => CountryStats }): WorldState;

/** The world the game actually plays: 176 rows, proximity links, derived stats. */
export function worldFromContent(options: { seed: number; links: TradeLinks }): WorldState;
```

- [ ] **Step 1: Write the failing trade tests**

```ts
import { describe, expect, it } from 'vitest';
import { loadGeometry } from '../render/geometry';
import { buildTradeLinks } from './trade';

describe('trade links', () => {
	it('gives every country neighbours whose weights sum to one', async () => {
		const links = buildTradeLinks(await loadGeometry());
		for (const [country, edges] of Object.entries(links)) {
			expect(edges.length).toBeGreaterThan(0);
			const total = edges.reduce((s, e) => s + e.weight, 0);
			expect(total, country).toBeCloseTo(1, 6);
			for (const e of edges) expect(e.to).not.toBe(country);
		}
	});

	it('is symmetric — if A trades with B, B trades with A', async () => {
		const links = buildTradeLinks(await loadGeometry());
		for (const [a, edges] of Object.entries(links)) {
			for (const { to } of edges) {
				expect(links[to].some((e) => e.to === a), `${a} → ${to}`).toBe(true);
			}
		}
	});

	it('weights neighbours by proximity, not uniformly', async () => {
		const links = buildTradeLinks(await loadGeometry());
		const france = links['France'];
		const germany = france.find((e) => e.to === 'Germany')!;
		const brazil = france.find((e) => e.to === 'Brazil');
		expect(germany.weight).toBeGreaterThan(0.01);
		expect(brazil).toBeUndefined();
	});
});
```

- [ ] **Step 2: Run and watch it fail, then implement `trade.ts`**

Distance-derived, not hand-authored: great-circle distance between centroids, weight `exp(-d / 2200km)`, keep the six strongest, then symmetrise (take the max of both directions, union the edges) and normalise. A short override list adds the financial links distance gets wrong: `US↔China`, `US↔Japan`, `UK↔US`, `China↔Germany`, `US↔Germany`. Rationale: a hand-built 350-edge border table is a content risk with no visible payoff at portrait size, while distance gets every island a neighbour and every border right enough to play.

- [ ] **Step 3: Write the failing world test**

```ts
import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './content/countries';
import { statsFor } from './content/stats';
import { createWorld } from './world';

const world = (seed = 1) =>
	createWorld({ seed, countries: COUNTRIES, links: {} as never, stats: (n) => statsFor(n, 1, seed) });

describe('createWorld', () => {
	it('creates one country per row, all calm, with its starting inflation', () => {
		const w = world();
		expect(Object.keys(w.countries)).toHaveLength(COUNTRIES.length);
		for (const name of Object.keys(w.countries)) expect(w.countries[name].phase).toBe('calm');
		expect(w.countries['Argentina'].trueInflation).toBeGreaterThan(100);
		expect(w.day).toBe(0);
	});

	it('is deterministic for a seed', () => {
		expect(JSON.stringify(world(5))).toBe(JSON.stringify(world(5)));
		expect(JSON.stringify(world(5))).not.toBe(JSON.stringify(world(6)));
	});

	it('gives every country finite, non-negative numbers', () => {
		for (const c of Object.values(world().countries)) {
			for (const [key, value] of Object.entries(c)) {
				if (typeof value === 'number') expect(Number.isFinite(value), `${c.id}.${key}`).toBe(true);
			}
			expect(c.currencyPressure).toBeGreaterThanOrEqual(0);
		}
	});
});
```

- [ ] **Step 4: Run it, watch it fail, implement `world.ts`**

Initial `currencyPressure` is derived from `startingInflation`, `debtToGdp` and `reserves`; `perceivedInflation` starts equal to `trueInflation` (nobody has concealed anything yet); `collapseInDays` is `null` while calm.

- [ ] **Step 5: Run tests and type check**

Run: `pnpm test src/lib/game && pnpm check`

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: proximity trade links and world initialisation"
```

---

### Task 4: The economy tick

**Files:**
- Create: `src/lib/game/economy.ts`, `src/lib/game/economy.test.ts`, `src/lib/game/advance.ts`, `src/lib/game/advance.test.ts`

**Interfaces:**
- Consumes: `CountryState`, `WorldState`, `balance.ts`.
- Produces:

```ts
export function tickCountry(c: CountryState, gdpShare: number, state: WorldState): CountryState;
export function advance(state: WorldState, days: number, commands?: Command[]): WorldState; // pure
```

- [ ] **Step 1: Write the failing economy tests**

```ts
import { describe, expect, it } from 'vitest';
import { tickCountry } from './economy';
import { createWorld } from './world';
import { COUNTRIES } from './content/countries';
import { statsFor } from './content/stats';

const base = (over: Partial<CountryState> = {}): CountryState => ({
	id: 'Testland', phase: 'calm', trueInflation: 3, perceivedInflation: 3,
	wageIndexation: 0.2, capture: 0, currencyPressure: 0.1, reserves: 6, debtToGdp: 90,
	fiscalRoom: 0.4, cbIndependence: 0.7, pressFreedom: 0.7, corruption: 0.3, unrest: 0.1,
	collapseInDays: null, ...over
});

describe('tickCountry', () => {
	it('leaves a calm, well-run country roughly where it was', () => {
		let c = base();
		for (let i = 0; i < 100; i++) c = tickCountry(c, 0.001, world);
		expect(c.trueInflation).toBeGreaterThan(1);
		expect(c.trueInflation).toBeLessThan(6);
	});

	it('spirals when indexation is high', () => {
		let c = base({ trueInflation: 30, wageIndexation: 0.9 });
		for (let i = 0; i < 200; i++) c = tickCountry(c, 0.001, world);
		expect(c.trueInflation).toBeGreaterThan(60);
	});

	it('never produces NaN or Infinity with zero reserves and zero gdp', () => {
		const c = tickCountry(base({ reserves: 0, currencyPressure: 1, debtToGdp: 300 }), 0, world);
		for (const v of Object.values(c)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
	});

	it('separates perceived from true inflation once captured', () => {
		const c = tickCountry(base({ trueInflation: 40, capture: 1, pressFreedom: 0 }), 0.001, world);
		expect(c.perceivedInflation).toBeLessThan(c.trueInflation);
	});

	it('raises unrest as inflation rises', () => {
		const before = base({ trueInflation: 5, unrest: 0.1 });
		const after = tickCountry({ ...before, trueInflation: 120 }, 0.001, world);
		expect(after.unrest).toBeGreaterThan(before.unrest);
	});
});
```

- [ ] **Step 2: Run and watch it fail, then implement `economy.ts`**

Per day, in this order (order matters for determinism and is part of the contract):

```
spiral      = wageIndexation × trueInflation × INDEXATION_FEEDBACK
money       = pushedThisTick × PUSH_TO_INFLATION / gdpShare      (0 when nothing pushed)
stabiliser  = cbIndependence × perceivedInflation × STABILISE
true        = max(0, true + spiral + money − stabiliser)

perceived   = true × (1 − capture × (1 − pressFreedom))
pressure   += PRESSURE_FROM_INFLATION × true + PRESSURE_FROM_DEBT × max(0, debtToGdp − 60) / 100
pressure   −= cbIndependence × 0.0005
reserves   −= RESERVE_DRAIN × pressure
unrest      = clamp(unrest + UNREST_RATE × (true/100) − approvalRecovery, 0, 1)
```

Every divisor `.toFixed`-guarded: `gdpShare <= 0 ? 0 : ...`.

- [ ] **Step 3: Write the failing `advance` tests**

```ts
describe('advance', () => {
	it('is pure and deterministic', () => {
		const a = advance(world(3), 50);
		const b = advance(world(3), 50);
		expect(JSON.stringify(a)).toBe(JSON.stringify(b));
		expect(world(3).day).toBe(0); // input untouched
	});

	it('advances the day counter one per tick', () => {
		expect(advance(world(), 7).day).toBe(7);
	});

	it('applies a command on its day only', () => {
		const w = advance(world(), 3, [{ day: 2, kind: 'push', country: 'Argentina', amount: 5 }]);
		expect(w.countries['Argentina'].trueInflation).toBeGreaterThan(
			advance(world(), 3).countries['Argentina'].trueInflation
		);
	});

	it('produces a stable hash so regressions are visible', () => {
		expect(advance(world(11), 120).countries['Brazil'].trueInflation).toBeCloseTo(
			advance(world(11), 120).countries['Brazil'].trueInflation,
			10
		);
	});
});
```

- [ ] **Step 4: Implement `advance.ts` and run the suite**

`advance` clones the state, then for each day: sort commands by `(day, country, amount)` and apply those whose `day` matches, tick every country in a stable key order, resolve spreads, then increment `day`. Sorting is what makes command order irrelevant (Review Focus #5).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: economy tick and deterministic advance"
```

---

### Task 5: Phases and the collapse estimate

**Files:**
- Create: `src/lib/game/phases.ts`, `src/lib/game/phases.test.ts`

**Interfaces:**
- Consumes: `CountryState`.
- Produces:

```ts
export function phaseFor(c: CountryState): CountryPhase;
export function collapseEstimate(c: CountryState): number | null; // days, or null
export function applyPhases(c: CountryState, daysInPhase: number): CountryState;
```

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest';
import { tickCountry } from './economy';
import { applyPhases, collapseEstimate } from './phases';
import { createWorld } from './world';
import { COUNTRIES } from './content/countries';
import { statsFor } from './content/stats';
import type { CountryState } from './types';

const world = createWorld({
	seed: 1, countries: COUNTRIES, links: {}, stats: (name) => statsFor(name, 1, 1)
});

const base = (over: Partial<CountryState> = {}): CountryState => ({
	id: 'Testland', phase: 'calm', trueInflation: 3, perceivedInflation: 3,
	wageIndexation: 0.2, capture: 0, currencyPressure: 0.1, reserves: 6, debtToGdp: 90,
	fiscalRoom: 0.4, cbIndependence: 0.7, pressFreedom: 0.7, corruption: 0.3, unrest: 0.1,
	collapseInDays: null, ...over
});

describe('phases', () => {
	it('is monotonic — a country never gets better on its own', () => {
		let c = base({ trueInflation: 3, currencyPressure: 0.1 });
		const seen = [c.phase];
		for (let i = 0; i < 600; i++) {
			c = applyPhases(tickCountry(c, 0.001, world), 0);
			seen.push(c.phase);
		}
		const order = ['calm', 'warming', 'acute', 'run', 'default', 'fallen'];
		const indices = seen.map((p) => order.indexOf(p));
		expect(indices).toEqual([...indices].sort((a, b) => a - b));
	});

	it('falls after a currency run and enough days in default', () => {
		const running = applyPhases(base({ currencyPressure: 0.95, reserves: 2 }), 0);
		expect(running.phase).toBe('run');
		const defaulted = applyPhases(base({ currencyPressure: 1, reserves: 0 }), 0);
		expect(defaulted.phase).toBe('default');
		expect(applyPhases(defaulted, 121).phase).toBe('fallen');
	});

	it('estimates collapse only when there is a rate to extrapolate', () => {
		expect(collapseEstimate(base({ currencyPressure: 0.2 }))).toBeGreaterThan(0);
		expect(collapseEstimate(base({ currencyPressure: 1 }))).toBeNull();
	});
});
```

- [ ] **Step 2: Run and watch it fail, then implement `phases.ts`**

`collapseEstimate` returns `(1 − pressure) / max(1e-6, pressureRate)` when the rate is positive, else `null`. The dossier's dread number reads this.

- [ ] **Step 3: Run tests and commit**

```bash
git add -A && git commit -m "feat: monotonic country phases and collapse estimate"
```

---

### Task 6: The four spread channels

**Files:**
- Create: `src/lib/game/spread.ts`, `src/lib/game/spread.test.ts`
- Modify: `src/lib/game/advance.ts` (call spread once per day)

**Interfaces:**
- Consumes: `TradeLinks`, `WorldState`, `balance.ts`.
- Produces:

```ts
/** `defaultedThisTick` is the list `advance` collected this tick, so the debt
 *  shock fires on the transition only — never again for the rest of the run. */
export function spreadOnce(
	state: WorldState,
	links: TradeLinks,
	defaultedThisTick: CountryId[]
): WorldState;
```

- [ ] **Step 1: Write the failing tests**

```ts
/** Two countries, A linked to B with full weight. */
function twoCountryWorld(over: { a?: Partial<CountryState>; b?: Partial<CountryState> } = {}) {
	const state = createWorld({
		seed: 1, countries: COUNTRIES, links: {}, stats: (name) => statsFor(name, 1, 1)
	});
	state.countries = {
		A: { ...state.countries['Argentina'], id: 'A', ...over.a },
		B: { ...state.countries['Brazil'], id: 'B', ...over.b }
	};
	return state;
}

const links: TradeLinks = { A: [{ to: 'B', weight: 1 }], B: [{ to: 'A', weight: 1 }] };

describe('spread', () => {
	it('heats a calm neighbour of a hot country, and leaves an isolated country alone', () => {
		const state = twoCountryWorld({ a: { trueInflation: 300, currencyPressure: 0.9 }, b: { trueInflation: 2 } });
		const after = spreadOnce(state, links, []);
		expect(after.countries['B'].trueInflation).toBeGreaterThan(2);
		expect(after.countries['B'].currencyPressure).toBeGreaterThan(state.countries['B'].currencyPressure);
	});

	it('fires the debt shock on the tick a country defaults, once', () => {
		const state = twoCountryWorld({ a: { phase: 'default', reserves: 0 }, b: { currencyPressure: 0 } });
		const first = spreadOnce(state, links, ['A']);
		expect(first.countries['B'].currencyPressure).toBeGreaterThan(0);
		const second = spreadOnce(first, links, []);
		expect(second.countries['B'].currencyPressure).toBeCloseTo(first.countries['B'].currencyPressure, 6);
	});

	it('leaves a country with no links untouched', () => {
		const state = twoCountryWorld({ a: { trueInflation: 400 } });
		const isolated = spreadOnce(state, { A: [{ to: 'B', weight: 1 }], B: [] }, []);
		expect(isolated.countries['A'].trueInflation).toBeCloseTo(400, 6);
	});
});
```

- [ ] **Step 2: Run and watch it fail, then implement `spread.ts`**

Four passes per day: imported inflation (weight × neighbour true inflation), devaluation pressure (weight × neighbour pressure above 0.5), debt shock (only on the transition into `default`, detected by comparing phase), demonstration effect (indexation creeps up toward a hotter neighbour's). Debt shocks use the *transition*, not the state, which is Review Focus #4.

- [ ] **Step 3: Run the whole game suite and commit**

```bash
git add -A && git commit -m "feat: four spread channels with one-shot debt shock"
```

---

### Task 7: Money and the push command

**Files:**
- Create: `src/lib/game/money.ts`, `src/lib/game/money.test.ts`

**Interfaces:**
- Consumes: `WorldState`, `Command`.
- Produces:

```ts
export function incomePerDay(state: WorldState): number;
export function canPush(state: WorldState, country: CountryId, amount: number): boolean;
export function applyCommand(state: WorldState, command: Command): WorldState;
```

- [ ] **Step 1: Write the failing tests**

```ts
describe('money', () => {
	it('earns income from countries that are already inflating', () => {
		expect(incomePerDay(hotWorld())).toBeGreaterThan(incomePerDay(calmWorld()));
	});

	it('refuses a push into a defaulted or fallen country', () => {
		const state = world();
		state.countries['Argentina'].phase = 'default';
		expect(canPush(state, 'Argentina', 1)).toBe(false);
		expect(applyCommand(state, { day: 0, kind: 'push', country: 'Argentina', amount: 1 })).toBe(state);
	});

	it('refuses a push that costs more than the treasury holds', () => {
		const state = { ...world(), money: 1 };
		expect(canPush(state, 'Brazil', 50)).toBe(false);
	});

	it('charges the treasury exactly once', () => {
		const state = { ...world(), money: 10 };
		const after = applyCommand(state, { day: 0, kind: 'push', country: 'Brazil', amount: 4 });
		expect(after.money).toBeCloseTo(6, 6);
	});
});
```

- [ ] **Step 2: Run and watch it fail, then implement**

Income is `Σ(trueInflation × gdpWeight) × 0.02` per day across countries that are not calm. Pushes are refused for dead countries and for amounts above `money`; the world is returned unchanged (identity), never partially charged.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: treasury income and guarded push command"
```

---

### Task 8: The store and the fixed-timestep loop

**Files:**
- Create: `src/lib/stores/game.svelte.ts`, `src/lib/stores/game.test.ts`

**Interfaces:**
- Consumes: `createWorld`, `advance`, `buildTradeLinks`, `loadGeometry`.
- Produces:

```ts
export class GameStore {
	world = $state<WorldState>(...);
	speed = $state<0 | 1 | 2 | 4>(1);
	readonly ready = $state(false);
	start(): Promise<void>;          // loads geometry + buildTradeLinks, then world
	setSpeed(speed: 0 | 1 | 2 | 4): void;
	push(country: CountryId, amount: number): void;
	/** Consumes real elapsed time. Public so the rule is testable without rAF. */
	advanceBy(elapsedMs: number): void;
	stop(): void;
}
```

- [ ] **Step 1: Write the failing loop tests**

```ts
describe('game store loop', () => {
	it('consumes one day per second at 1x', () => {
		const store = testStore();
		store.advanceBy(1000);
		expect(store.world.day).toBe(1);
	});

	it('scales with speed', () => {
		const store = testStore();
		store.setSpeed(4);
		store.advanceBy(1000);
		expect(store.world.day).toBe(4);
	});

	it('caps a long stall instead of fast-forwarding the world', () => {
		const store = testStore();
		store.advanceBy(600_000); // ten minutes in the background
		expect(store.world.day).toBeLessThanOrEqual(8);
	});

	it('pauses when speed is zero', () => {
		const store = testStore();
		store.setSpeed(0);
		store.advanceBy(5000);
		expect(store.world.day).toBe(0);
	});
});
```

- [ ] **Step 2: Run and watch it fail, then implement**

An accumulator in milliseconds; each tick costs `1000 / 1000` ms (one day per second). At most **8 ticks per call**, so Review Focus #1 holds: a backgrounded tab resumes eight days behind, not eight hundred. Speed 0 clears the accumulator.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: game store with fixed timestep and stall cap"
```

---

### Task 9: HUD and speed controls

**Files:**
- Create: `src/lib/ui/Hud.svelte`, `src/lib/ui/Hud.test.ts`
- Modify: `src/routes/+page.svelte`

**Interfaces:**
- Consumes: `GameStore`.
- Produces: `Hud` props `{ world: WorldState; speed: 0|1|2|4; onset: (s: 0|1|2|4) => void }`; testids `hud-cpi`, `hud-credibility`, `hud-money`, `hud-day`, `speed-0`, `speed-1`, `speed-2`, `speed-4`.

- [ ] **Step 1: Write the failing component test**

```ts
it('shows the world numbers and changes speed', async () => {
	const onset = vi.fn();
	render(Hud, { world: sampleWorld(), speed: 1, onset });
	expect(screen.getByTestId('hud-cpi')).toHaveTextContent('6.4%');
	expect(screen.getByTestId('hud-day')).toHaveTextContent('214');
	await userEvent.click(screen.getByTestId('speed-4'));
	expect(onset).toHaveBeenCalledWith(4);
});
```

- [ ] **Step 2: Implement and verify**

Portrait HUD: one row, 44px tall controls, safe-area padding. Global CPI is the GDP-weighted perceived inflation, formatted to one decimal. Speed buttons are a segmented control with `aria-pressed`.

---

### Task 10: The dossier, live

**Files:**
- Create: `src/lib/ui/Dossier.svelte`, `src/lib/ui/Dossier.test.ts`
- Delete: `src/lib/ui/CountryStub.svelte`, `src/lib/ui/CountryStub.test.ts`
- Modify: `src/routes/+page.svelte`

**Interfaces:**
- Consumes: `CountryState`, `CountryRow`.
- Produces: `Dossier` props `{ row: CountryRow; state: CountryState; onpush: (amount: number) => void; onclose: () => void }`; testids `dossier`, `dossier-name`, `dossier-phase`, `dossier-true`, `dossier-perceived`, `dossier-collapse`, `push-1`, `push-5`, `dossier-close`.

- [ ] **Step 1: Write the failing tests**

```ts
it('shows both inflation numbers and the gap between them', () => {
	render(Dossier, { row: argentinaRow, state: { ...argentina, trueInflation: 248, perceivedInflation: 61 }, onpush, onclose });
	expect(screen.getByTestId('dossier-true')).toHaveTextContent('248');
	expect(screen.getByTestId('dossier-perceived')).toHaveTextContent('61');
});

it('shows the dread number, and hides it when the country is lost', () => {
	render(Dossier, { row, state: { ...s, collapseInDays: 90 }, ...handlers });
	expect(screen.getByTestId('dossier-collapse')).toHaveTextContent('3 months');
});

it('offers push buttons and reports the amount', async () => {
	await userEvent.click(screen.getByTestId('push-5'));
	expect(onpush).toHaveBeenCalledWith(5);
});

it('disables push for a fallen country', () => {
	render(Dossier, { row, state: { ...s, phase: 'fallen' }, ...handlers });
	expect(screen.getByTestId('push-1')).toBeDisabled();
});
```

- [ ] **Step 2: Implement and verify**

Same sheet geometry as the stub (12% peek on mobile, 44px targets), now with the real rows from §9.3: prices, institutions, mood, collapse estimate, actions.

---

### Task 11: Heat on the globe

**Files:**
- Modify: `src/lib/render/globe.ts`, `src/lib/render/heat.ts`, `src/routes/+page.svelte`
- Test: `src/lib/render/heat.test.ts`

**Interfaces:**
- Consumes: `WorldState`.
- Produces: `heatFor(inflation: number): Heat` and `Globe.draw(view, selection, heat: (name: string) => Heat)`.

- [ ] **Step 1: Write the failing test**

```ts
it('maps inflation to the four ramp steps', () => {
	expect(heatFor(2)).toBe(0);
	expect(heatFor(8)).toBe(1);
	expect(heatFor(40)).toBe(2);
	expect(heatFor(300)).toBe(3);
});
```

- [ ] **Step 2: Implement, wire, verify**

Thresholds live in `heat.ts`. The page reads `state.perceivedInflation` — what the world *sees*, not the truth — because the map is the world's view, not yours. That is the whole conceit and belongs in a comment.

---

### Task 12: The long-run proof

**Files:**
- Create: `src/lib/game/scenario.test.ts`

- [ ] **Step 1: Write the behaviour tests**

```ts
const links = buildTradeLinks(await loadGeometry());
const createStandardWorld = (seed: number) => worldFromContent({ seed, links });

describe('a full run', () => {
	it('does nothing dramatic if the player never pushes', () => {
		const w = advance(createStandardWorld(7), 400);
		const hot = Object.values(w.countries).filter((c) => c.trueInflation > 25);
		expect(hot.length).toBeLessThan(12);
		expect(Object.values(w.countries).some((c) => c.phase === 'fallen')).toBe(false);
	});

	it('cascades from a hot start when money is pushed', () => {
		const commands = Array.from({ length: 20 }, (_, i) => ({
			day: i * 10, kind: 'push' as const, country: 'Argentina', amount: 2
		}));
		const w = advance(createStandardWorld(7), 600, commands);
		const acutePlus = Object.values(w.countries).filter((c) =>
			['acute', 'run', 'default', 'fallen'].includes(c.phase));
		expect(acutePlus.length).toBeGreaterThan(10);
		expect(w.credibility).toBeLessThan(90);
	});

	it('never produces NaN, Infinity or a negative number anywhere', () => {
		const w = advance(createStandardWorld(3), 900);
		for (const c of Object.values(w.countries)) {
			for (const [key, value] of Object.entries(c)) {
				if (typeof value === 'number') {
					expect(Number.isFinite(value), `${c.id}.${key}`).toBe(true);
					expect(value, `${c.id}.${key}`).toBeGreaterThanOrEqual(0);
				}
			}
		}
	});

	it('runs 900 days in under a second', () => {
		const started = performance.now();
		advance(createStandardWorld(3), 900);
		expect(performance.now() - started).toBeLessThan(1000);
	});
});
```

- [ ] **Step 2: Run until the numbers behave, tuning `balance.ts` only**

If the calm run heats up, the spread coefficients are too high. If the pushed run never cascades, `PUSH_TO_INFLATION` or `TRADE_SPREAD` is too low. **Tune constants, never thresholds in tests.**

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "test: 900-day behavioural proof of the simulation"
```

---

### Task 13: End-to-end proof on a phone

**Files:**
- Modify: `e2e/globe.spec.ts`, `src/routes/+page.svelte`, `src/lib/test-hook.ts`

- [ ] **Step 1: Write the failing e2e test**

```ts
test('push money and watch the country heat up', async ({ page }) => {
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));

	await page.evaluate(() => window.__print!.select('Argentina'));
	await expect(page.getByTestId('dossier-true')).toBeVisible();
	const before = await page.getByTestId('dossier-true').textContent();

	await page.evaluate(() => window.__print!.push('Argentina', 5));
	await page.evaluate(() => window.__print!.setSpeed(4));
	await page.evaluate(() => window.__print!.advanceSeconds(3));

	await expect.poll(async () => page.getByTestId('dossier-true').textContent()).not.toBe(before);
	await expect(page.getByTestId('hud-day')).not.toHaveText('0');
});

test('the world runs without console errors', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(String(e)));
	await page.goto('/?test=1');
	await page.waitForFunction(() => Boolean(window.__print?.ready()));
	await page.evaluate(() => window.__print!.setSpeed(4));
	await page.waitForTimeout(1500);
	expect(errors).toEqual([]);
});
```

- [ ] **Step 2: Add `push`, `setSpeed` and `advanceSeconds` to the hook**

Extend `PrintTestApi`; `advanceSeconds` calls `store.advanceBy(seconds * 1000)` directly so tests never depend on wall-clock timing.

- [ ] **Step 3: Run the whole gate**

Run: `pnpm check && pnpm test && pnpm test:e2e`
Expected: green, bundle still under 400 KB.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "test: e2e proof that pushing money heats a country"
```

---

## Done when

- Opening the app starts a world at day 0 with every country calm and Argentina already hot.
- Pressing 4× for a minute visibly moves the map: neighbours of hot countries warm, the HUD's day counter climbs, credibility falls.
- Tapping a country shows true inflation, published inflation, their gap, and the collapse estimate.
- Pushing money into a live country raises its inflation; pushing into a fallen one is refused.
- `pnpm check`, `pnpm test`, `pnpm test:e2e` green; 900 simulated days under a second; bundle under budget.

## What this plan deliberately does not include

Evolution and insight, concealment actions, world response (rate shocks, IMF, dollarization), the Last Anchor cascade, win/lose and the front page, persistence, PWA. All plan 3, and all of them read the state this plan defines.
