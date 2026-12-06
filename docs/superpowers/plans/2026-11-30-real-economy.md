# Output and Unemployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add output gaps and unemployment so disinflation costs jobs, slack weakens wages, jobs widen deficits and unrest, and a shrinking economy pays the player less.

**Architecture:** One pure module, `real.ts`, owns the gap and the labour market; `economy.ts` calls it with the day's inflation surprise and real rate. `macro.ts` and `money.ts` read the resulting fields.

**Tech Stack:** TypeScript, Svelte 5, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-30-real-economy-design.md`

## Global Constraints

- Deterministic; no RNG; one pass per day.
- Save version 1; defaults derived from starting inflation.
- All tunables in `balance.ts` with units.
- Passive 401 days: stagnant, zero defaults. Scripted win still wins.
- No new dependency; bundle under 400 KB gzip.

## Review Focus

- **Legacy saves:** missing `outputGap`/`unemployment` must not NaN and must start sane.
- **Sign of the surprise:** actual below expected must lower the gap and raise unemployment; the reverse must not.
- **Slack:** mass unemployment must weaken the spiral, not strengthen it.
- **Fiscal feedback:** unemployment must widen the primary deficit, not shrink it.
- **Income:** a collapsed economy must not pay more; the clamp must hold.
- **Passive stability:** calm countries must not drift into mass unemployment on their own.

---

### Task 1: State and defaults

**Files:** `types.ts`, `balance.ts`, `world.ts`, `persistence.ts`, tests.

**Interfaces:** `outputGap: number`, `unemployment: number` on `CountryState`. Constants `REAL_DEMAND = 10`, `SURPRISE_DEMAND = 5`, `GAP_RETURN = 0.02`, `NATURAL_UNEMPLOYMENT = 5`, `OKUN = 0.5`, `U_SPEED = 0.05`, `SLACK = 0.5`, `UNREST_JOBS = 0.002`, `UI_COST = 0.4`, `GAP_MIN = -15`, `GAP_MAX = 10`, `U_MAX = 40`.

- [ ] Failing tests: world starts `gap 0`, `u = clamp(5 + startingInflation/50, 5, 25)`; legacy save missing both loads with those defaults and finite values.
- [ ] Implement, green, commit `feat: output gap and unemployment state`.

---

### Task 2: The real-economy step

**Files:** `src/lib/game/real.ts`, `src/lib/game/real.test.ts`.

**Interfaces:** `stepReal(c: CountryState, realRate: number, trueInflation: number, expectedInflation: number): CountryState` — pure; updates `outputGap` and `unemployment` only.

- [ ] Failing tests: true below expected lowers the gap and raises unemployment; true above expected raises the gap and lowers unemployment; a high real rate lowers the gap; with no surprise and zero real rate the gap returns toward 0; gap and unemployment clamp to their ranges; NaN inputs leave finite values.
- [ ] Implement per the design's two equations; green; commit `feat: a Phillips-style gap and Okun's law`.

---

### Task 3: Wire the real economy in

**Files:** `economy.ts`, `economy.test.ts`.

- [ ] Failing tests: slack reduces the spiral (same country, unemployment 5 vs 18); unemployment adds unrest; disinflation from `true < expected` raises unemployment after 60 days; fields are returned finite.
- [ ] Implement: call `stepReal` at the end of `tickCountry` with today's true and expected; multiply the spiral by `1 − SLACK × clamp((u − NATURAL)/15, 0, 0.6)`; add `UNREST_JOBS`.
- [ ] Green, commit `feat: disinflation costs jobs and slack cools wages`.

---

### Task 4: Fiscal and income feedback

**Files:** `macro.ts`, `money.ts`, tests.

- [ ] Failing tests: `primary deficit` gains `UI_COST × clamp((u − NATURAL)/10, 0, 2)` (via debt rising faster at high unemployment with the same inflation); `incomePerDay` is lower with a negative output gap and clamped 0.5–1.2.
- [ ] Implement, green, commit `feat: jobs widen the deficit and shrink the payout`.

---

### Task 5: Balance proof

**Files:** `scenario.test.ts`, `balance.ts` (constants only).

- [ ] Failing tests: passive 401 days stagnant with zero defaults; scripted win; `outputGap` in −15..10, `unemployment` in 0..40, both finite for 900 days; a reform-heavy run ends with higher unemployment than an untouched one.
- [ ] Tune only new constants; never loosen assertions. Green, commit `feat: prove the jobs trade-off is bounded`.

---

### Task 6: Jobs line and e2e

**Files:** `Dossier.svelte`, `Dossier.test.ts`, `e2e/jobs.spec.ts`.

- [ ] Failing test: the line renders `Unemployment 12%` and `Output −3% below potential`; output above potential reads `above`; near zero reads `at`.
- [ ] Implement under Money, `data-testid="dossier-jobs"`, `dossier-unemployment`, `dossier-output`.
- [ ] E2E: Argentina shows jobs and a positive unemployment; Switzerland shows a low one; advancing 120 days keeps both numeric; no console errors.
- [ ] `pnpm check && pnpm test && pnpm test:e2e`; commit, push, deploy.

## Self-Review

- Spec coverage: state (T1), gap/Okun (T2), slack/unrest (T3), fiscal/income (T4), balance (T5), screen/e2e (T6).
- Interfaces consistent: `stepReal` signature used once, downstream fields read directly.
- Review Focus mapped: legacy (T1), surprise sign (T2), slack (T3), fiscal (T4), income (T4), passive (T5).
