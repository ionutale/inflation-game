/**
 * Every tunable in the simulation, in one place, with its unit.
 * Changing a number here is how the game is balanced; never change a test
 * threshold to match a number.
 */

/** Percent per day added to inflation at full wage indexation. */
export const INDEXATION_FEEDBACK = 0.02;

/** The most one day of printing can add, so tiny economies cannot be nuked. */
export const MAX_PUSH_INFLATION = 12;

/** Days a country needs before it will absorb another round of printing. */
export const PUSH_COOLDOWN = 15;

/** The most of the backlog that arrives in any one day. */
export const PUSH_FLOW = 8;

/** Percentage points per day when a country's own output is pushed as money. */
export const PUSH_TO_INFLATION = 40;

/** Percent per day of stabilisation per percent of perceived inflation.
 *  Only the first 40 points are stabilisable: past that, indexed wages outrun
 *  any rate rise, which is what makes hyperinflation possible at all. */
export const STABILISE = 0.04;

/** Credibility points lost per day per 10% of perceived inflation. */
export const CREDIBILITY_DECAY = 0.02;

/** Credibility points regained per day while perceived inflation is under 5%. */
export const CREDIBILITY_REGEN = 0.01;

/** Months of reserves lost per day at full currency pressure. */
export const RESERVE_DRAIN = 0.05;

/** Pressure converges toward its target at this rate per day (~100-day response). */
export const PRESSURE_RATE = 0.01;

/** Target pressure from true inflation: 100% inflation sits halfway to a run. */
export const PRESSURE_TARGET_INFLATION = 0.005;

/** Target pressure from debt: 100 points above 60% of GDP adds 0.25. */
export const PRESSURE_TARGET_DEBT = 0.003;

/** Unrest added per day per 100% of true inflation. */
export const UNREST_RATE = 0.01;

/** Indexation gained per day while inflation stays above 20%. */
export const INDEXATION_GROWTH = 0.0008;

/** Percent per day that prices drift up even with no money printing. */
export const PRICE_DRIFT = 0.12;

/** Where prices settle when nobody is printing. */
export const CALM_ANCHOR = 2.5;

/** Share of the gap to the anchor closed each day once printing stops. */
export const CALM_COOLING = 0.03;

/** Indexation lost per day while inflation is under control. */
export const INDEXATION_DECAY = 0.0002;

/** Imported inflation per neighbour weight unit. */
export const TRADE_SPREAD = 0.00012;

/** Pressure imported from a neighbour already in a currency run. */
export const DEVALUATION_SPREAD = 0.3;

/** Indexation imported from a neighbour's wage-setting, per day. */
export const DEMONSTRATION_SPREAD = 0.00008;

/** Pressure added to every neighbour on the day a country defaults. */
export const DEBT_SHOCK = 0.05;

/** Days in default before a country is fallen. */
export const FALLEN_AFTER_DAYS = 120;

/** Days in the background the simulation will catch up on, at most. */
export const MAX_CATCHUP_TICKS = 8;

/** Billions per day, per unit of (inflation/100 × gdp share) across non-calm countries. */
export const INCOME_RATE = 14;

/** Credibility below which the world starts raising rates everywhere. */
export const CREDIBILITY_SHOCK_BELOW = 40;

/** Days before the IMF will look at the same country again. */
export const IMF_COOLDOWN = 240;

/** Grace after a capture before the world can notice and call the Fund. */
export const IMF_GRACE = 30;

/** Annual percent a floating currency drifts down even in calm markets. */
export const FX_CRAWL = 4;

/** Annual percent added at pressure 1, quadratic above pressure 0.4. */
export const FX_PRESSURE_GAIN = 260;

/** Annual percent added when import cover is gone, before dollarisation. */
export const FX_RUN_GAIN = 1400;

/** Annual percent of depreciation added per point of inflation above 10%. */
export const FX_INFLATION_GAIN = 0.35;

/** Extra depreciation when world credibility falls: a global risk premium. */
export const FX_CRED_RISK = 0.5;

/** Share of a devaluation that reaches domestic prices. */
export const FX_PASS_THROUGH = 0.5;

/** Most percentage points a single day of devaluation can add. */
export const PASS_THROUGH_CAP = 2;

/** How much dollarisation removes from the inflation-tax base. */
export const DOLLAR_SHRINK = 0.7;

/** Daily speed at which dollarisation rises toward its target. */
export const DOLLAR_RISE = 0.02;

/** Daily speed at which dollarisation unwinds in calm. */
export const DOLLAR_DECAY = 0.001;

/** Months of cover a peg spends per day defending at full pressure. */
export const PEG_DEFENCE = 0.02;

/** Cover (months) below which a peg breaks, before reserves hit zero. */
export const PEG_BREAK_AT = 1;

/** Fraction the official rate steps down when a peg breaks. */
export const PEG_BREAK = 0.35;

/** Unrest per day per unit of pressure a euro member cannot devalue away. */
export const EURO_PRESSURE_UNREST = 0.002;

/** Dollarisation above which a currency can be abandoned. */
export const FX_LOSS_DOLLARIZATION = 0.85;

/** True inflation above which an abandoned currency is lost. */
export const FX_LOSS_INFLATION = 200;

/** Parallel premium above which an abandoned currency is lost. */
export const FX_LOSS_PREMIUM = 1;

/** Exchange-rate index above which a currency is finished. */
export const FX_LOSS_RATE = 10000;

/** Hard ceiling on the index, so no screen or save can hold an absurd number. */
export const FX_MAX = 1e6;

/** Unrest per day per unit of parallel premium. */
export const FX_PREMIUM_UNREST = 0.01;

/** Daily speed at which expectations move toward their target (~2 weeks). */
export const EXPECT_LEARNING = 0.06;

/** The rate a calm central bank charges, annual percent. */
export const NEUTRAL_RATE = 2;

/** How hard the policy rate responds to the expected-inflation gap. */
export const TAYLOR_SLOPE = 1.5;

/** Nothing useful happens above this nominal rate. */
export const POLICY_MAX = 200;

/** Floor on the real-rate multiplier applied to stabilisation. */
export const REAL_FLOOR = 0.25;

/** Ceiling on the real-rate multiplier applied to stabilisation. */
export const REAL_CAP = 2;

/** Baseline primary deficit, percent of GDP per year. */
export const PRIMARY_DEFICIT = 2;

/** Real growth, percent per year, which erodes debt. */
export const GROWTH = 2;

/** Currency held by the public at zero expected inflation, percent of GDP. */
export const MONEY_BASE = 15;

/** Cagan sensitivity of money demand to expected inflation. */
export const CAGAN = 2;

/** Risk premium added to interest per point of debt above 60% of GDP. */
export const DEBT_RISK = 0.02;

/** Risk premium added to interest per unit of currency pressure. */
export const PRESSURE_RISK = 2;

/** Debt as a share of GDP cannot exceed this. */
export const DEBT_MAX = 400;

/** Most of the debt stock inflation can wipe out in a year, percent. */
export const DEBT_EROSION_MAX = 10;

/** Gap points lost per point of real interest rate. */
export const REAL_DEMAND = 3;

/** Gap points per point of inflation surprise. */
export const SURPRISE_DEMAND = 3.5;

/** Share of the output gap closed each day. */
export const GAP_RETURN = 0.05;

/** Unemployment that inflation does not move. */
export const NATURAL_UNEMPLOYMENT = 5;

/** Gap points per point of unemployment (Okun). */
export const OKUN = 1;

/** Share of the gap to target unemployment closed each day. */
export const U_SPEED = 0.08;

/** How much slack cuts the wage spiral, at 15 points of excess unemployment. */
export const SLACK = 0.6;

/** Unrest per day per 10 points of excess unemployment. */
export const UNREST_JOBS = 0.002;

/** Primary deficit added per 10 points of excess unemployment, percent of GDP. */
export const UI_COST = 0.4;

/** Real rates beyond this are treated as this, for demand. */
export const REAL_CAP_GAP = 10;

/** Inflation surprises beyond this are treated as this, for demand. */
export const SURPRISE_CAP = 30;

/** Gap points lost per point of inflation above 20% (a supply shock). */
export const SUPPLY_SHOCK = 1;

/** Output gap floor, percent of potential. */
export const GAP_MIN = -15;

/** Output gap ceiling, percent of potential. */
export const GAP_MAX = 10;

/** Unemployment ceiling, percent of the labour force. */
export const U_MAX = 40;
