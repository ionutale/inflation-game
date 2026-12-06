# Output, jobs and the cost of disinflation — design (phase 3a)

## Intent

The model prices money, beliefs and debt, but there is no real economy: no
output, no unemployment, and disinflation is free. This phase makes slack real,
so the player chooses between inflation's unrest and the unemployment of
fighting it. It is the first half of phase 3; elections, IMF conditionality and
price controls are 3b and sit on these numbers.

## Goals

1. **Output gap** per country, moved by the real interest rate, inflation
   surprises and a slow return to potential.
2. **Unemployment** follows the gap (Okun), so a credible disinflation visibly
   costs jobs while a captured bank lets inflation run.
3. **Slack disciplines wages**: high unemployment weakens the wage spiral.
4. **Automatic stabilisers**: unemployment raises the primary deficit, tying the
   real economy back into the fiscal loop.
5. **Jobs feed unrest and income**: unemployment adds unrest (which erodes
   capture), and a shrinking economy reduces the player's income.
6. One line in the dossier: `Jobs — Unemployment 12% · Output −3% below potential`.

## Non-goals

- A full labour market (participation, vacancies, matching).
- Sectoral output, productivity or long-run growth.
- Elections, coalitions, IMF austerity, price controls (3b).
- Replacing `gdpWeight`; the map's economic size stays fixed.

## Anti-goals

- A passive world that spirals into mass unemployment on its own.
- Disinflation that is painless; the player must feel the trade.
- A second unrest system that double-counts inflation.

## State

Add to `CountryState`:

| field | meaning |
|---|---|
| `outputGap: number` | percent of potential output, −15..+10 |
| `unemployment: number` | percent, 0..40 |

## The daily rules

```
surprise = clamp(trueInflation − expectedInflation, −30, +30)
real     = clamp(realRate, −10, +10)
supply   = SUPPLY_SHOCK × max(0, trueInflation − 20)
demand   = −REAL_DEMAND × real + SURPRISE_DEMAND × surprise − supply
gap     += demand / 365 − GAP_RETURN × gap
gap      = clamp(gap, −15, +10)

targetU  = NATURAL_UNEMPLOYMENT − OKUN × gap
u       += (targetU − u) × U_SPEED
u        = clamp(u, 0, 40)
```

Starting values: `gap = 0`; `unemployment` from the country's starting
inflation (`5 + inflation/50`, capped 25) so Argentina opens with a labour
problem and Switzerland does not.

`REAL_DEMAND = 3`, `SURPRISE_DEMAND = 3.5`, `SUPPLY_SHOCK = 1` (high
inflation destroys output), `GAP_RETURN = 0.05`,
`NATURAL_UNEMPLOYMENT = 5`, `OKUN = 1`, `U_SPEED = 0.08`.

The supply term is why hyperinflation is a depression rather than a boom, and
why stabilising from a hyperinflation can be expansionary. The jobs cost of
disinflation lives in the moderate range, where the surprise dominates.

**Wages.** The spiral is multiplied by
`1 − SLACK × clamp((u − NATURAL) / 15, 0, 1)`, `SLACK = 0.6`: mass
unemployment cuts wage pressure by up to 60%.

**Unrest.** `unrest += UNREST_JOBS × clamp((u − NATURAL)/10, 0, 1)`, with
`UNREST_JOBS = 0.002` per day at ten points of excess unemployment. Inflation's
existing unrest term is unchanged.

**Fiscal.** The primary deficit gains `UI_COST × clamp((u − NATURAL)/10, 0, 2)`
percentage points, `UI_COST = 0.4`. A jobs crisis widens the deficit, which
widens debt, which raises pressure.

**Income.** `incomePerDay` scales each country's contribution by
`clamp(1 + gap/100, 0.5, 1.2)`: a collapsed economy pays the player less.

## Screen

Under Money, one line:

```
JOBS  Unemployment 12% · Output −3% below potential
```

`data-testid="dossier-jobs"`, `dossier-unemployment`, `dossier-output`. Output
shows `+x% above` when positive, `−x% below` when negative, `at` when near zero.

## Balance

Disinflation now has a real cost: `reform` (already −20% true inflation) creates
a surprise, which lowers the gap, raises unemployment and unrest. A credible
central bank with high rates also lowers the gap through `REAL_DEMAND`. The
brakes: gap mean-reverts at 2%/day, unemployment moves at 5%/day, and unrest per
jobless point is small.

The scenario suite must prove: passive 401 days stagnant, zero defaults; win
still reachable; output/unemployment finite and in range for 900 days; a
disinflation run ends with higher unemployment than the same run left alone.

## Constraints

- Deterministic; no RNG; one pass per day.
- All tunables in `balance.ts` with units.
- Save version 1; defaults from starting inflation at load.
- No new dependency.

## Verification

- Unit: surprise disinflation raises unemployment and lowers the gap; a high
  real rate lowers the gap; slack weakens the spiral; unemployment widens the
  primary deficit; income falls with the gap; defaults and clamps.
- Scenario: passive, win, disinflation-cost comparison, finiteness.
- UI + e2e: the Jobs line renders on a crisis start and a calm one.

## Left to the builder

- Exact demand, Okun and slack coefficients, fitted to the balance rows.
- Whether to display the gap as percent of potential or as a level.
- The starting unemployment curve.
