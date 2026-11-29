# Inflation Game

**You are inflation.** Print money, capture institutions, and bankrupt the world before it replaces its currency.

A Plague Inc-shaped strategy game where the pathogen is monetary. Spread through trade and devaluation, hide the truth behind a captured statistics office, and survive the moment the world builds money you cannot print.

**Play:** https://inflation-game-one.vercel.app

---

## The idea

Every country carries two inflation numbers: the **published** one, and the **real** one. The gap between them is your stealth. Capture the statistics office and the world keeps reading a calm number while prices climb.

You win by bankrupting every country — 176 of them. You lose when credibility hits zero and the surviving economies sign a hard-money pact. The Last Anchor is the finale: when the last reserve currency falls, there is nowhere left to run to.

- Real-time with pause (1× / 2× / 4×), one tick = one day
- Deterministic simulation: same seed and same commands produce the same world
- 176 countries with real statistics, 15 evolution nodes across three branches
- Rate shocks, IMF programs, capital controls, dollarization
- Three endings

## Controls

- **Drag** the globe to spin it, **pinch** to zoom, **tap** a country for its dossier
- **Push** money into a country to start its spiral
- **Buy influence** to capture institutions and hide the truth
- **Evolve** spends insight earned at thresholds
- **Missions** shows the path to the win condition
- Tap **CPI** or **Credibility** in the HUD to see what they mean and what to do

## Run it

```bash
pnpm install
pnpm dev        # http://localhost:5221
pnpm test       # unit tests
pnpm test:e2e   # Playwright, builds first
pnpm check      # svelte-check
```

Requires Node 24+ and pnpm.

## Stack

SvelteKit 3 + Svelte 5 (runes), TypeScript, `d3-geo` for the globe, canvas for rendering, Vitest and Playwright for tests, `adapter-static` with a `200.html` fallback, deployed on Vercel. Synthesised audio via WebAudio — no sound files anywhere.

```
src/lib/
  game/      pure simulation: economy, spread, phases, evolutions, endgame
  render/    projection, canvas globe, gestures, hit testing
  stores/    one WorldState, fixed timestep loop
  ui/        hud, dossier, evolution, missions, front page, settings
  audio/     synthesised sound and the drone bed
docs/        design document and implementation plans
```

## Status

Tagged **v1.0**. The next work is a balance pass against real play, and tightening the last few mechanics that are modelled but not yet fully surfaced.

## Licence

No licence file yet — treat it as source-available for reading, not for redistribution.
