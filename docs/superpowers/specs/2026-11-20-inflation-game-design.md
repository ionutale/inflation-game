# Inflation Game — Design

**Status:** draft for approval
**Title:** *Inflation Game*
**Date:** 2026-11-20
**Shape:** mobile-first portrait web game, real-time with pause, single player

---

## 1. Intent

You are inflation. Not a person, not an organization — a *process*, released into the world economy, and your goal is to become permanent.

Plague Inc gave us the shape: a small thing spreads across a world map, you spend points to mutate it, a hidden simulation decides what happens, and the tension is that being noticeable gets you killed. Inflation Game keeps that skeleton and swaps the pathogen.

The swap is not cosmetic, because inflation behaves differently from a virus in four ways that become the four pillars of this game:

1. **It is invisible if you define the measurement.** Inflation has a *perceived* value and an *actual* value, and the gap between them is your stealth. Capturing a statistics office is a real mechanic, not a joke.
2. **It spreads through money, not air.** Trade, debt and competitive devaluation move it. Your neighbours devaluing forces everyone else to follow — so infecting your neighbour is a force multiplier, not just a score.
3. **It cannot kill people directly; it bankrupts institutions.** The kill condition is default: currency run → reserves gone → government can't pay → the currency is abandoned.
4. **It can be permanently cured.** A country can dollarize, or the world can adopt a new unit of account. That is the only real loss condition, and it is thematically perfect: **you are killed by a new currency.**

**Tone:** dark satire with real economics underneath. The numbers are plausible; the presentation is a financial broadsheet that has given up.

**Audience:** you. One person, one thumb, 20–25 minutes per run, domain-literate, replaying to see how the different starts behave. This is not tuned for strangers — the copy assumes you know what a central bank is, the onboarding is five lines, and losing is expected.

---

## 2. What a run feels like

You pick an origin story — *Emerging Market*, *War Economy*, *Pandemic Stimulus*, *Energy Shock* — which seeds your first country and your starting rules. Then for about 600–900 simulated days you do three things:

- **Push money** into countries you already touch. Spread happens on its own once you are seeded; money is how you make it faster and deeper, and it is always visible.
- **Hide.** Every mutation that makes you stronger also costs credibility unless you buy it quietly.
- **Wait for the world to notice.** Because it will. It is on a timer driven by one number, and you can see that number falling.

Early game you are boring. Headline CPI is 4%, analysts are calm, a central bank chair says the word "transitory" and everyone nods. You are quietly buying the machinery of permanence: indexation clauses, a friendly governor, a revised basket.

Late game you are not boring. The spread argues for itself — every neighbour that devalues drags the next one in — and the world's response arrives as a wave of rate shocks and currency replacements that you can no longer outrun, only survive.

---

## 3. Goals

- The loop is understood within 90 seconds, by someone who already knows what central banks do, on a phone, with one thumb.
- Every run produces at least three "I caused that" moments and one headline you want to screenshot.
- The model is deterministic and testable: same seed + same inputs = same world, always.
- A full run fits a commute. No save-scumming required; losing should be interesting.

## 4. Non-goals

- Not an economic simulator. No IS-LM, no DSGE, no attempt to be pedagogically correct.
- Not multiplayer, not a leaderboard, not live-service.
- No real-time 3D, no video, no generated imagery.
- Not a teaching tool for schools; if it teaches, that's a side effect.

## 5. Anti-goals

Things that would make this a failure even if it runs:

- **Spreadsheet with a map.** If the player reads numbers more than they watch the globe, it is broken.
- **Punishment without signal.** If credibility falls and the player can't say *why*, it is broken.
- **Name-calling satire.** Jokes aimed at real named people age badly and start fights. Punch at institutions, euphemisms and the genre of central-bank language, never at individuals.
- **A phone game with a desktop UI.** If any screen scrolls horizontally or needs a mouse, it is broken.
- **Balance by difficulty sliders.** The world's counterplay must be legible, not a hidden multiplier.

## 6. Constraints

- **Mobile-first portrait.** 390×844 is the reference viewport; the layout must also survive 360×640 and landscape (landscape is a supported but secondary layout).
- **One-thumb reach.** Primary actions live in the bottom third.
- **Tap targets ≥ 44 CSS px**, everywhere, at any zoom.
- **Works offline** after first load (PWA).
- **No backend.** All state client-side, persisted to localStorage.
- **No CDN assets.** Fonts self-hosted via Fontsource, GeoJSON bundled.
- Per workspace conventions: SvelteKit 3 + Svelte 5, client-only, `pnpm`.

---

## 7. Approaches considered

### 7.1 Game shape

| Approach | Trade | Verdict |
|---|---|---|
| **Real-time with pause** (Plague Inc shape) | Hardest to balance; the only one where "watch it spread" lands | **Chosen** |
| Turn-based quarters | Easy to tune, fully legible, zero dread — nothing happens while you think | Rejected |
| Event-deck satire | Best writing, weakest model; the corruption fantasy becomes dialogue | Rejected |

Mitigation for the balancing risk: the simulation is a deterministic fixed-timestep tick. "Real time" is presentation only — 1×/2×/3× multiply how many ticks are consumed per frame, never what a tick does. Balance is therefore reproducible and unit-testable.

### 7.2 Map

| Approach | Trade | Verdict |
|---|---|---|
| **Rotatable globe** | Fills a portrait screen, gestures do the work, tapping *near* a country snaps to it | **Chosen** |
| Flat atlas, pan + zoom | Familiar, but at rest a 2:1 world leaves ~80% of a portrait screen empty | Rejected |
| Continent carousel of flat maps | Solves legibility, loses the world-at-a-glance fantasy | Rejected |

The globe is an identity choice as much as a technical one: a spinning planet says *global empire*; a flat briefing map says *office*.

### 7.3 Simulation fidelity

| Approach | Trade | Verdict |
|---|---|---|
| **Hand-tuned abstract model** per country, ~12 state variables | Readable, tunable by feel, cheap to test | **Chosen** |
| Real macro model (coupled ODEs) | Defensible, unbalanceable, opaque to players | Rejected |
| Pure narrative rules | Cheap, but the map would not matter | Rejected |

---

## 8. The game

### 8.1 The central mechanic: perceived vs actual

Every country carries two inflation numbers.

- **Actual inflation** drives wages, prices, unrest, currency pressure. It is what makes the country fall.
- **Perceived inflation** is what the world sees — the published figure. It drives the *world's response*: credibility loss, rate shocks, IMF programs.

The gap between them is **concealment**, and concealment is the game. Buying it is why the INSTITUTIONS branch exists. Your opening move in every run is to make the published number lie.

```
concealment = f(capture of statistics office, press freedom, corruption)
perceived   = actual − concealment × actual
```

The player never sees `actual` until they've captured the statistics office, at which point both numbers appear in the dossier — and the gap becomes the most satisfying number on screen.

### 8.2 Three resources

| Resource | Flows from | Spent on | Failure mode |
|---|---|---|---|
| **Money printed** ($) | Actual inflation × economy size, per day | Pushing money into countries, spreading | You become visible |
| **Credibility** (0–100, global) | Slow regen while perceived inflation is low | Deniability, blame, cover stories | The world acts |
| **Insight** | Threshold events: wage spiral, currency run, institution captured, country fallen | Evolution tree | You stall |

Credibility is the world's shield, not yours: it starts at 100 and you are spending someone else's money. That inversion is the whole joke.

**Insight is one global pool. Money is spent per country. Capture is per country.** That asymmetry is deliberate and load-bearing — see §8.5. You evolve once, but you occupy 176 times.

### 8.3 Per-country state

Twelve numbers and a state machine. Every country is a small machine with the same shape.

```
trueInflation       annualised %          perceivedInflation  published %
wageIndexation      0–1  entrenchment     capture             0–1  concealment
currencyPressure    0–1  → run             reserves            months of imports
debtToGdp           %                     fiscalRoom          0–1
cbIndependence      0–1                   pressFreedom        0–1
corruption          0–1                   unrest              0–1
```

**States:** `calm → warming → acute → run → default → fallen`

**Bankrupt** means `default` or `fallen`. `run` is not bankrupt — it is a currency in flight, and it can still be rescued. The distinction matters because it is the win condition.

- `calm`: perceived inflation low, institutions intact
- `warming`: wages start chasing, first rate hikes
- `acute`: indexation active, currency sliding, protests
- `run`: capital flight, reserves draining fast
- `default`: government cannot pay; institutions collapse; **exports rot at 2×**
- `fallen`: the currency is abandoned. Permanently yours, immune to countermeasures, and a permanent contagion source.

### 8.4 Spread

Four channels, all using country adjacency + trade weights:

1. **Trade contagion** — imported energy and commodity prices. Fast, shallow, weak.
2. **Competitive devaluation** — a devaluing neighbour makes your exports expensive; your government faces pressure to match. **This is the engine.** It means infecting neighbours compounds.
3. **Debt contagion** — a default burns foreign creditors; nearby banking systems take the loss.
4. **Demonstration effect** — wage claims copy across borders through unions and politics. Slow, permanent (raises `wageIndexation`).

**Spread is automatic.** Once a country is seeded, all four channels run every tick without input. The player is not the propagator, the player is the accelerant: money pushed into a country raises its `trueInflation`, which raises every channel's output. This is the Plague Inc shape on purpose — watching a continent turn orange on its own is the point, and it only works if it happens while you are doing something else.

The globe is therefore not decoration: panning to a country is a strategic act, because its neighbours are its infection rate.

### 8.5 Evolution tree

Three branches, five tiers, Plague Inc grammar but economic vocabulary. Every *visible* mutation costs credibility at purchase (+3 to +8); hidden ones (in INSTITUTIONS) cost money instead. This is the central trade: you can be strong or you can be quiet.

**TRANSMISSION** — makes money move
1. Deficit spending (free) → 2. Bond monetization → 3. Wage indexation → 4. Helicopter drop → 5. Currency union break

**NARRATIVE** — keeps the published number down
1. "Transitory" (free) → 2. "Supply chains" → 3. "Greedflation" → 4. "Base effects" → 5. "It's actually deflation"

**INSTITUTIONS** — makes it permanent
1. Capture the statistics office (free) → 2. Friendly central bank governor → 3. Prosecute the auditor → 4. Emergency powers → 5. Abolish the currency

**The tree unlocks techniques; applying them is a per-country act.** Buying *Capture the statistics office* gives you the capability anywhere; doing it in Argentina costs money, takes about a quarter of simulated time, and an IMF program can undo it there. Concealment is therefore an allocation you manage across the map, not a global switch. Without this split the institutions branch is a checkbox and the world's counterplay is cosmetic.

**Active abilities** (cooldown, cost credibility):
- **Deniability** — 30 days of calm: perceived inflation is frozen.
- **Blame** — shift unrest onto a scapegoat (speculators, unions, "foreign central banks"). Big unrest drop in one country; small credibility cost.
- **Reform** — announce austerity: true inflation drops for a quarter while you keep the printed money. The most dishonest button in the game.

### 8.6 The world fights back

Counterplay is telegraphed, never hidden. Each response has a visible cause and a visible warning:

| Response | Trigger | Effect |
|---|---|---|
| Rate shock | Global perceived inflation above threshold | True inflation −, growth −, unrest + |
| IMF program | A country reaches `acute` | Restores `cbIndependence`, cuts `capture` |
| Capital controls | A currency run begins | Cuts trade links, halves spread |
| **Dollarization** | A country's `credibility` is destroyed | Country is *lost to you permanently* |
| **The Last Anchor** | The final reserve-currency issuer goes `default` | No safe haven remains; every solvent country enters a cascade (below) |
| **The Pact** | Credibility reaches 0 | Endgame: stable countries adopt a hard-money regime |

### 8.7 Win and lose

- **Win — "The Denomination":** **all 176 countries are bankrupt** (`default` or `fallen`). Nothing is left that could be a safe haven, so the world's unit of account no longer means anything. There is no partial credit and no "enough damage" threshold — the map must be entirely dark.
- **The Last Anchor:** the last safe haven is defined as the final `calm`/`warming` **reserve-currency issuer** (United States, euro area, Japan, United Kingdom, Switzerland, China). When it goes `default`, dollarization and capital flight have nowhere to go: every remaining solvent country enters a collapse countdown of **60–90 days**, visible on the globe as an inbound wave. The finale is a countdown you watch, not a checklist you grind — but the countdown only starts because you bankrupted the anchor, and any country lost to dollarization before that point still has to be reached.
- **Lose — "The New Money":** credibility hits 0 **and 6 or more Tier 1 economies are `calm` or `warming`**. A 30-day countdown starts during which you can still flip a Tier 1 country and break the pact. You are killed by a currency that cannot be printed, and you can watch it happen and fail to stop it.
- **Joke ending — "Transitory Forever":** stalled with no money, no insight and no entrenchment for 90 days. The world simply gets used to you. Neither win nor lose; a headline.

Tier 1 is the eight largest economies plus the four reserve-currency issuers: United States, China, Germany, Japan, India, United Kingdom, France, Brazil, Italy, Canada, Switzerland, Türkiye. It is no longer the win condition — it is the set that decides whether the Pact can form, and which countries count as anchors.

### 8.8 Pacing

| Phase | Days | Player experience |
|---|---|---|
| Quiet | 0–150 | Small numbers, everything feels fine, you buy concealment |
| Noticed | 150–400 | First rate shock, first IMF program, first country lost |
| Cascade | 400–700 | Devaluation loops, defaults, the map turns orange faster than you can act |
| Endgame | 700+ | The Pact countdown vs. your last three countries; then the Last Anchor falls and the map goes dark on its own |

**No softlock, by construction.** Every country has at least one trade edge, capital controls can always be broken with money (cost scales with resistance), and a country lost to dollarization before the Last Anchor falls must still be reached after it. The win state is therefore always attainable from any surviving position.

**Pace:** at 1×, one simulated day passes per real second. A 1,100-day run is therefore ~18 minutes at 1× and ~5 at 4×; with pausing and thinking, a real run lands at 20–25 minutes. Pause is free and encouraged; speed is for the stretches where you are waiting for a spiral to finish.

**Starting country is chosen, separately from origin.** The origin story is the *mechanism* (Pandemic Stimulus, Energy Shock, War Economy, Emerging Market); the country is the *seed*. Any of the 176 countries can be a start, so every country row derives its own opening state from its stats — no hand-balanced openers. A difficulty star rating is computed from reserves, fiscal room, central-bank independence and existing inflation, and shown on the picker, so choosing Switzerland is visibly choosing hard mode.

### 8.9 Onboarding

Ninety seconds, no tutorial level. A scripted opener runs on the first seed only:

1. **Point at the globe.** One sentence: *"You are inflation. Pick anywhere."* The globe nudges toward three highlighted countries.
2. **Tap.** The sheet opens with the dread number already visible.
3. **Push money.** One button, one consequence, one number that moves faster than the others.
4. **Wait three seconds.** Something spreads on its own into a neighbour. No words needed — this is the lesson the whole game rests on.
5. **Buy one narrative trait.** Watch the published number fall while the true one keeps climbing.

After that, coach marks are silent. Everything else is discovered in the dossier, which is written to explain itself.

**Intended first-run outcome:** built for one domain-literate player who will replay. The default run is **winnable but not comfortable** — the Pact should be visible and closing for the last two minutes, and a first run may well end in defeat. That is the correct outcome when the audience is you and the run is 20 minutes: a loss with a legible cause is a better teacher than a scripted victory, and the origin/start grid provides the replay.

**Copy register:** the dossier speaks to a reader who knows the vocabulary. `wage indexation`, `reserves`, `cb independence` appear as terms, not as tutorials. Explanations live in the glossary (§8.10), not in the HUD.

### 8.10 Satire systems

These are load-bearing, not decoration.

- **The ticker**: a one-line wire service at the bottom of the sheet, quoting institutions saying calm things while the map burns.
- **Generated headlines**: at each phase transition, a newspaper front page is composed from templates + real state (country, percentage, quarter). Used on the end screen, shareable as an image.
- **Euphemism glossary**: every narrative trait unlocks a definition, written as a press-release parody. The INSTITUTIONS branch unlocks the darkest entries.
- **Copy rule:** institutions, euphemisms and the genre of central-bank language are the target. Never named individuals, never real ethnic/national groups as villains.

---

## 9. Interface

Portrait, one hand. The globe is the world; the dossier is a bottom sheet.

### 9.1 Screens

1. **Origin picker** — 4 origin stories, each a card with a starting country and a one-line rule change.
2. **Globe (main)** — HUD row, globe, zoom controls, bottom sheet in four states.
3. **Evolution overlay** — full-screen, three columns, drag to scroll on mobile.
4. **The Front Page** — a scrollable newspaper of generated headlines; the run's story so far.
5. **End screen** — the front page that ends the run, plus a share card.
6. **Pause/brief** — what is happening and why, in plain sentences.

### 9.2 Globe

- Orthographic projection, hand-drawn on **canvas 2D** (not WebGL, not DOM SVG).
- Drag to rotate, pinch to zoom (2×–8×), double-tap to reset.
- **Hit testing via an offscreen ID buffer**: the same geometry is drawn once to a hidden canvas with a unique flat colour per country; a tap reads the pixel and returns the country. This makes *every* country clickable at any zoom, with zero polygon maths at runtime.
- Tap behaviour: if the tap lands on water or a country smaller than 44px, snap to the nearest country within 24px. The globe then *rotates the tapped country to the front and zooms to fit it* — the finger never has to be precise.
- Tap feedback: 120ms scale pop, haptic `navigator.vibrate(8)` where supported.

### 9.3 The sheet (four states)

| State | Height | Shows |
|---|---|---|
| Peek | 12% | selected country name, state, one dread number |
| Half | 46% | prices + institutions + collapse estimate + two actions |
| Full | 88% | everything, scrollable, including history sparkline |
| Closed | 0 | map only; sheet returns on next tap |

Drag to move between states; tap-outside closes. The globe stays visible and interactive above the sheet in every state.

**The dread number**: `COLLAPSES IN ~3 QTRS`. Never a percentage chance, always a time. It is the thing the player is really playing against, and it appears from the moment a country is `warming`.

**The institution rows are also controls.** Tapping *central bank*, *press* or *corruption* in the sheet opens a small action list — *buy a governor* (money, slow), *capture the statistics office* (money, a quarter), *prosecute the auditor* (money, fast, expensive in credibility). The sheet is where you spend, not just where you read. Every action is a discrete, timestamped command (§10.4).

### 9.4 Visual language

- **Palette:** near-black `#0d1117` ground; ember orange `#c9663a` for inflation; muted green `#4d9b6b` for the little credibility you have left; paper `#f4f1ea` for newspaper moments (end screen, front page).
- **Type:** `IBM Plex Mono` for every number (tabular, so columns never jitter); `Inter` for UI; `Newsreader` for headlines. Self-hosted via Fontsource.
- **Heat** is the only colour that matters: countries tint from slate to ember by perceived inflation, with a separate, subtler ring for concealment.
- **Motion budget:** the globe spins, the numbers count up, the sheet slides. Nothing else animates. Motion is information.

### 9.5 Accessibility

- Colour is never the only signal: heat also raises a country's edge, and the dossier states it in words.
- All interactive targets ≥ 44px at every zoom.
- `prefers-reduced-motion` disables the spin, pop and sheet spring.
- Screen-reader path: the globe has a parallel, keyboard-navigable country list; the dossier is a real dialog with a label.

---

## 10. Technical design

### 10.1 Stack

- **SvelteKit 3 + Svelte 5 (runes)**, client-only, PWA-installable, `pnpm`.
- `adapter({ fallback: '200.html' })` inside `sveltekit()` in `vite.config.ts`; no `svelte.config.js`.
- `export const ssr = false; export const prerender = false;` in `src/routes/+layout.ts`.
- `#lib` alias for imports; relative imports in tests.
- **No simulation dependencies.** Rendering may use `d3-geo` (orthographic projection with correct horizon clipping), `world-atlas` (110m TopoJSON) and `topojson-client`. The simulation itself has no dependencies at all.

### 10.2 Structure

```
src/
  lib/
    game/                 # pure TypeScript, no Svelte, fully deterministic
      types.ts            # Country, WorldState, Evolution, Event
      rng.ts              # mulberry32, seeded
      world.ts            # init from content + seed
      tick.ts             # advance(state, days) — the only entry point
      economy.ts          # inflation, wages, currency, reserves
      spread.ts           # the four contagion channels
      world-response.ts   # rate shocks, IMF, controls, dollarization, the Pact
      evolution.ts        # ownership, costs, effects
      events.ts           # threshold events → insight + headlines
      balance.ts          # every tunable constant, in one file
      content/
        countries.ts      # ~190 rows
        adjacency.ts      # trade weights
        evolutions.ts
        headlines.ts
        glossary.ts
        origins.ts
    render/               # globe
      projection.ts       # orthographic maths, pure
      globe.ts            # canvas draw
      hit-test.ts         # offscreen ID buffer
    stores/
      game.svelte.ts      # $state wrapper, rAF loop, fixed timestep, speed
      persistence.ts      # localStorage save/load, versioned
    ui/
      Hud.svelte
      Dossier.svelte
      Sheet.svelte
      Evolution.svelte
      FrontPage.svelte
      OriginPicker.svelte
  routes/
    +layout.ts
    +page.svelte
```

### 10.3 Simulation loop

- Fixed timestep: **one tick = one simulated day**; at 1×, one tick per real second.
- A rAF loop accumulates real time and consumes `speed × elapsed` ticks, capped at 30 ticks per frame so a backgrounded tab never spirals.
- Speeds: paused / 1× / 2× / 4×. `tick()` is pure: `advance(state, ticks) → state`, with RNG threaded explicitly through the state.
- **All input is discrete commands**: `{ tick, kind, target, amount }` pushed onto an ordered list, each applied at the start of its tick. No sliders, no hold-to-spend, no continuous sampling. This is what makes replay exact and what keeps the sheet to buttons a thumb can hit.
- Numbers render from the store; the canvas redraws on rotation/zoom and on a 100ms cadence while time is running.

### 10.4 Determinism and testing

- Seed lives in the save. Same seed + same ordered command list = identical world, always. The test harness replays a recorded command list and asserts a hash of the final state.
- Vitest covers: tick determinism (golden hash of world state after N ticks), invariants (`0 ≤ capture ≤ 1`, no NaN, money ≥ 0), the perceived/actual gap, spread monotonicity, no-softlock reachability, and a headless 1,100-day run that must produce a win, a loss and the joke ending from three known seeds.
- Playwright covers: tap country → sheet opens with the right name; pinch zoom keeps all countries tappable; a full run to the end screen; offline reload.

### 10.5 Performance budget

- First load < 400 KB gzipped (framework + TopoJSON + fonts subset).
- Steady state 60fps while dragging; sim tick ≤ 1ms for 190 countries.
- The globe redraws only when the view changes; the tick does not touch the canvas.
- Battery: the tick loop stops when the tab is hidden.

### 10.6 Save

Single JSON blob in `localStorage`, versioned, autosaved every 30 simulated days (≈30s at 1×, ≈8s at 4×) and on pause/exit. A full save is ~30 KB and writes in a few milliseconds, so this is cheap; saves are written off the animation frame. Restore is exact — the state is plain data, the sim has no hidden references.

---

## 11. Content work

The largest non-code effort, and it should be planned as such.

- **176 country rows** — `name` (the geometry key), region, `tier` (1–3), GDP weight, debt/GDP, starting inflation, reserves, central-bank independence, press freedom, corruption. This is exactly the feature set present in `world-atlas` 110m TopoJSON, so content and geometry can never disagree about what exists. Microstates absent from 110m are absent from the game. Approximate, dated to 2025, cited in a comment beside each row so the numbers look deliberate rather than invented.
- **Adjacency + trade weights** — a hand-built table of land borders plus the top financial links, ~400 edges.
- **25 evolution nodes** — name, cost, effect, credibility cost, one line of flavour.
- **~120 headlines** — templated with slots for country, figure and quarter, split by phase.
- **~40 glossary entries** — the euphemism dictionary.
- **4 origin stories** — starting country, stat modifiers, one rule change each.

---

## 12. Milestones

| # | Milestone | Prove |
|---|---|---|
| 0 | Skeleton, globe renders, drag/pinch, tap → country id | The map is fun to touch |
| 1 | Sim core + one live dossier | Numbers behave |
| 2 | Push money + spread + states | The world reacts |
| 3 | Evolution + concealment | The central trade works |
| 4 | World response + win/lose | A run can end |
| 5 | Content pass | It's funny |
| 6 | Polish, PWA, balance | It's a game |

M0–M2 is the minimum "is this worth continuing" proof. M3 is where it either becomes a game or doesn't.

---

## 13. Calls I made (check these)

- **Capture is per country; techniques are global.** You buy *Capture the statistics office* once, then apply it in Argentina, then in Türkiye. Concealment is an allocation across 176 machines, not a switch. Without this the institutions branch is a checkbox and the IMF counterplay is decorative.
- **Spread is automatic; money is the accelerant.** Once seeded, a country infects its neighbours on its own. This is the only version where "watch it turn orange" works, and it means the player's job is escalation and timing, not propagation.
- **Starting country is chosen freely; origin story is chosen separately.** Any of the 176 countries is a legal start, difficulty is derived and displayed as stars. No hand-balanced openers.
- **All input is discrete commands.** Buttons, not sliders — better for thumbs, trivial to replay, and it keeps the determinism contract honest.
- **Global credibility is one number**, not per-country. Simpler to read, and it makes the world feel like a single nervous organism. Per-country exposure still exists as `capture` and `unrest`.
- **Concealment is bi-directional**: it hides *your* inflation from the world, and it also hides the truth from you until you've bought the capture. That discomfort is deliberate.
- **176 countries, not 190 and not 24 regions.** The set is defined by the geometry that actually ships, so "every country is clickable" is true by construction rather than by promise.
- **Win/lose have different accounting.** Win is literal and total: all 176 countries bankrupt. Lose is political: 6 of 12 Tier 1 stable when credibility dies. The Tier 1 set therefore decides the Pact and defines the anchors, not the victory.
- **The Last Anchor cascade** exists so the last ten minutes of a winning run are a countdown rather than a hunt for a country behind capital controls. Same requirement, better ending.
- **The globe rotates to the tapped country.** This solves fat fingers without shrinking ambition.
- **Canvas 2D with `d3-geo` for projection, not SVG and not WebGL.** `d3-geo` handles horizon clipping correctly, which hand-rolled orthographic maths gets wrong at the limb; the canvas plus an ID buffer makes hit testing exact at every zoom.
- **No audio in v1.** A drone and a rate-hike sting would be great; they're not worth the first-build risk.
- **English only.** No i18n plumbing in v1, but no hard-coded string concatenation either.

## 14. Open questions for the human

1. **Title** — *Inflation Game*. The trait you buy on day one is still called "Transitory"; the game is not.
2. **Real countries, real numbers, real names in copy.** Punch at institutions, euphemisms and central-bank language; never at peoples or named individuals. This rule governs the entire copy pass in §11.
3. **Default difficulty** — open until the audience question is settled (see the note in §8.9).
