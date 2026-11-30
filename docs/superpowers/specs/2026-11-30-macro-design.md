# Expectations, policy rate and the fiscal loop — design (phase 2 of 3)

## Intent

Prices and the exchange rate exist; the economy's *beliefs* and its *budget* do
not. `perceivedInflation` only hides the truth, and `debtToGdp` is a frozen
number. This phase makes concealment a time-buying strategy with a cost, gives
the central bank a reaction function that captured institutions can disable, and
makes printing meet the debt it leaves behind.

Depends on phase 1: expectations are anchored by the credibility of a central
bank whose currency already moves.

## Goals

1. **Expected inflation** per country, learning from the published number, with
   a credible central bank pulling it toward target and a captured one letting
   it follow the street.
2. **A policy rate** set by a Taylor-style rule, tempered by central-bank
   independence, so a captured bank runs a deeply negative real rate and a
   credible one can actually disinflate.
3. **Wages chase expectations, not truth.** Concealment lowers the spiral while
   it lasts; when the truth leaks, expectations catch up and the bill arrives.
4. **A fiscal block:** primary deficit, interest on debt at the policy rate plus
   a risk premium, and the inflation tax (Cagan money demand). Debt/GDP evolves.
   High rates and high debt can now tip a country on their own.
5. One compact **Money** section in the dossier: expected inflation, policy and
   real rate, debt, interest bill.

## Non-goals

- Output, unemployment, elections, IMF conditionality (phase 3).
- A bond market, term structure or auctions.
- Country-level credibility as a second resource; world credibility stays.
- Individual tax rates; the primary balance is a single number per country.
- Player-visible central-bank balance sheets.

## Anti-goals

- A passive world that defaults on its own.
- A fiscal block that only ever punishes; credible countries must be rewarded.
- Numbers that need a spreadsheet to read on a phone.

## State

Add to `CountryState`:

| field | meaning |
|---|---|
| `expectedInflation: number` | annualised %, what wages and prices assume |
| `policyRate: number` | annualised %, the central bank's rate |

`debtToGdp` becomes dynamic (already exists).

## The daily rules

**Expectations.** Target:

```
anchor  = cbIndependence × credibility / 100
target  = perceivedInflation × (1 − anchor) + TARGET_INFLATION × anchor
expected += (target − expected) × EXPECT_LEARNING
```

`EXPECT_LEARNING = 0.06` per day (about a fortnight to half-way).
Deniability freezes the published number, so expectations drift toward the
anchor while it lasts — that is what the ability is buying.
Perceived is the published number, so **a lie works until it is seen**.

**Policy rate.**

```
gap    = expected − TARGET_INFLATION
policy = NEUTRAL_RATE + cbIndependence × TAYLOR_SLOPE × gap
real   = policy − expected
```

`NEUTRAL_RATE = 2`, `TAYLOR_SLOPE = 1.5`, clamped to `[0, 200]`. A captured bank
(`cbIndependence` low) leaves the real rate deeply negative in a crisis; a
credible one runs a positive real rate.

**Disinflation.** The existing stabiliser is scaled by the real rate:

```
stabiliser = cbIndependence × perceived × STABILISE × clamp(1 + real / 50, 0.25, 2)
```

So a credible bank disinflates harder, and a captured one loses three quarters of
its power. No new inflation term is added for negative rates: the loss of
stabilisation is the punishment.

**Wages.** Indexation growth and the spiral read `expectedInflation` instead of
`trueInflation`. `INDEXATION_GROWTH` applies while `expected > 20`.

**Fiscal, per day (annualised, divided by 365 where needed).**

```
risk       = max(0, debtToGdp − 60) × DEBT_RISK + pressure × PRESSURE_RISK
rate       = policyRate + risk
interest   = debtToGdp × rate / 100          (percent of GDP per year)
primary    = PRIMARY_DEFICIT × (1 − fiscalRoom)
moneyDemand= MONEY_BASE × exp(−expected / 100 × CAGAN)
seigniorage= expected / 100 × moneyDemand × 100
debtToGdp += (debtToGdp × (rate − GROWTH) / 100 + primary − seigniorage) / 365
```

`GROWTH = 2`, `PRIMARY_DEFICIT = 2`, `MONEY_BASE = 15`, `CAGAN = 2`,
`DEBT_RISK = 0.02`, `PRESSURE_RISK = 2`. Debt is clamped to 0..400.

The inflation tax has a Laffer peak: past roughly 50% expected inflation, more
printing raises less revenue, so deficits widen exactly when inflation is worst.

`fiscalRoom` already exists per country; it now controls the primary deficit
rather than sitting inert.

**Pressure** keeps reading debt/GDP, so the fiscal block reaches the currency
through the existing channel; no second coupling is added.

## Screen

Dossier, one compact block under Currency:

```
MONEY
Expected 48% · Policy 12% (real −36%)
Debt 118% of GDP · Interest 6.1% of GDP
```

Two lines. Rates are rounded; the real rate carries its sign. A `captured bank`
tag sits beside Policy when `cbIndependence < 0.35`, because that is the fact
that explains the number.

## Balance

The loop is: printing → expectations → policy rate → real rate → stabilisation
→ debt → pressure → currency → prices. Three brakes:

- expectations learn slowly, so concealment buys real (temporary) time;
- the stabiliser is capped at 2× and floored at 0.25×, so no sign flip explodes;
- debt dynamics are annualised and clamped, and the primary deficit is small.

The scenario suite must prove: passive 400 days stagnant with zero defaults;
the scripted win still wins; `expected`, `policyRate`, `debtToGdp` finite and in
range; a country with `cbIndependence = 0.05` ends hotter than one at `0.95`
from the same start.

## Constraints

- Deterministic, no RNG; all constants in `balance.ts` with units.
- One pass per day; no world loop added.
- Save version stays 1; new fields default from the country's starting inflation
  and a neutral rate.
- No new dependency.

## Verification

- Unit: expectations convergence and anchoring; captured vs credible real rate;
  stabiliser scaling; debt rises under high rates, falls under seigniorage;
  Laffer shape (revenue peaks then falls); legacy save defaults; dossier block.
- Scenario: passive, win, finiteness, captured-hotter-than-credible.
- E2E: the Money block is visible and the real rate is negative for a captured
  crisis country.

## Left to the builder

- Exact `EXPECT_LEARNING`, `TAYLOR_SLOPE`, `PRIMARY_DEFICIT`, `CAGAN` values,
  fitted to the balance rows.
- Whether the Money block shows one decimal or rounds.
- How to phrase the captured-bank tag.
