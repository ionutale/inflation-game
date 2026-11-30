# Motion pass — design

## Intent

The game reads as a still diagram that occasionally changes numbers. The sim is
alive (money spreading, unrest climbing, the world reacting), but the screen
almost never says so. This pass makes every surface answer the player, and makes
the world feel like it is still running when the player is not touching it.

Direction chosen: **feel and atmosphere together** — tactile feedback on every
press, plus ambient life on the globe.

## Today

- Globe: camera flights, momentum, tap rings, fear vignette. All on demand.
- HUD: a `bump` keyframe when CPI/credibility change.
- Dossier: `pop` on mount, `flash` when money is spent, `bump` on numbers.
- Everything else — seven overlays, all buttons, the ticker, the ending, every
  list, every bar — appears and changes with no transition.
- `settings.motion` already toggles `html.no-motion`, which forces CSS animation
  and transition durations to ~0. There is no JS motion to gate yet.

## Goals

1. Every tap answers within one frame: press scale, glow, and a refusal shake
   when an action cannot be afforded.
2. Overlays enter and leave instead of popping; lists stagger in.
3. Numbers and bars travel to their new value instead of teleporting.
4. The globe has ambient life while a run is live: breathing glow, embers, a
   slowly closing vignette. Nothing ambient on the start screen or after an
   ending.
5. All of it obeys `settings.motion` and `prefers-reduced-motion`.

## Non-goals

- No new dependency (no GSAP, no Motion One). Svelte's own transitions plus CSS
  are enough and keep the bundle at ~192 KB gzip.
- No continuous canvas repaint. The globe keeps its on-demand draw model.
- No layout redesign. Positions, sizes, and information stay as they are.
- No motion that hides information or delays a decision (no long intro
  sequences, no unskippable reveals).

## Anti-goals

- Motion that costs frames: no per-frame DOM lookups, no layout-thrashing
  reads, no filters on the full-screen layers.
- Motion that fights the simulation: the tick loop must not wait on animation.
- Motion the player cannot turn off.

## Constraints

- Unit tests read text synchronously (`$4.2B` right after render), so number
  animation must set the final value on first paint and only animate on
  *changes*.
- E2E checks element counts right after an action, so any out-transition must
  stay short (≤ 220 ms) and must not block removal indefinitely.
- The HUD is a fixed stack; transform-based press feedback must not introduce
  containing blocks that break `position: fixed` children (no `transform` on the
  stack itself).
- iOS Safari: `will-change` only on layers that actually animate, and never on
  the canvas.

## Approaches

1. **CSS keyframes only.** Cheapest, but cannot stagger from data, cannot
   animate numbers, and cannot know when a purchase failed.
2. **Svelte transitions + CSS tokens + a small TS motion helper (chosen).**
   Svelte already owns mount/unmount for overlays, so `fly`/`fade`/`scale` are
   free; CSS handles press feedback; one ~60-line helper covers count-up and
   refusal shake. No dependency, testable in isolation.
3. **A motion library.** More capability than needed, ~15–30 KB gzip, a new
   vocabulary to learn, and it duplicates what Svelte already does.

## The design

**Tokens.** In `app.css`: `--ease-out`, `--ease-spring`, `--t-fast` (90 ms),
`--t-base` (200 ms), `--t-slow` (420 ms). Every component uses these, so the
whole game changes pace in one place.

**Press feedback.** Global rules: `button` scales to 0.96 on `:active` over
`--t-fast`, reveals an ember-tinted inner glow via `::after`, and keeps a
visible `:focus-visible` ring. Applies to chips, speeds, origins, nodes, pushes,
ability buttons, and the ending's actions with no per-component work.

**Refusal.** A `shake(node)` action adds a class for 320 ms and removes it. Used
where an action is rejected for cost (pushes, abilities, evolution nodes):
shake + the price flashes red. Gated on `settings.motion`.

**Overlays.** `{#if}` blocks get `in:fly` / `out:fade` (start: `fly` from below
plus a scrim fade; dossier: rises from the bottom edge; endings: a held blackout
then content rises). Durations ≤ 240 ms in, ≤ 180 ms out.

**Stagger.** Lists (origins, evolution branches, objectives, institutions,
ending headlines) set `animation-delay: calc(var(--i) * 28ms)` from their index,
so a panel assembles rather than appearing.

**Numbers.** `countUp` action: first paint writes the formatted value instantly;
later changes tween from the previous value over `--t-base` with the same
formatter. Used for HUD treasury/income and dossier treasury. Bars get a width
transition instead.

**Ticker.** Keyed on its line: new line rises in, old is replaced. No marquee.

**Ambience.** One `Ambience.svelte` layer between the canvas and the HUD, pure
CSS: a slow drifting ember glow (40 s), 7 rising embers (12–22 s, staggered),
and a vignette that breathes with the world's fear. Mounted only while a run is
live and no overlay is open. `pointer-events: none`, no filters, no canvas
repaint.

**Ending.** Blackout fades in, then kicker, title, line, headlines, stats, and
actions rise in sequence (60 ms apart). The final headline is the loudest thing
on screen.

## Motion and accessibility

`html.no-motion` already zeroes CSS durations; the helper additionally checks
the class and `prefers-reduced-motion` before starting any rAF, so JS animation
stops too. Ambience is CSS-only and disappears under `no-motion`. Nothing is
conveyed by motion alone: every change a motion shows is also a text change.

## Left to the builder

- Exact ember count and opacity, tuned by eye on a real phone.
- Whether the dossier page transition is a rise or a scale; pick by feel.
- The precise easing of the globe's existing flight is untouched.
