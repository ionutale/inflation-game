# Audio redesign — design

## Intent

The current kit sounds like a browser: one raw oscillator or a burst of white
noise per event, no shared bus, no space, no transient. The game's world is
paper, presses, wood, metal and debt. The sounds should read as those objects,
quietly, so that pressing a button feels like touching the machine rather than
triggering a notification.

Palette chosen: **physical and analogue**, slightly lo-fi. The bed is rebuilt
too — it currently thins out to a hum within seconds.

## Why synthesis, not samples

1. **Runtime synthesis (chosen).** No files, no licensing, offline-safe, still
   ~196 KB. Every event is layered oscillators, filtered noise and envelopes.
2. **Recorded sample pack.** More realistic, but adds 300–800 KB, needs
   licensing, and fights the PWA's offline-first size budget.
3. **Commissioned audio.** Best result, wrong scope for a solo build.

The gap between (1) and (2) is smaller than it used to be: layered noise
transients, band-passed resonance, a real impulse response and a compressor do
most of the work of "expensive".

## The bus

One lazily-created `AudioContext` per page, unlocked by the first gesture
(existing behaviour). Signal path:

```
voice → dry gain ─┐
                  ├→ tone shelf (lowpass 12 kHz) → compressor → master → out
voice → reverb send┘        (convolver, generated 1.1 s stereo impulse)
```

- Compressor: threshold −18 dB, ratio 4, attack 3 ms, release 120 ms. Glues the
  layers and stops stacked sounds clipping.
- Reverb send per voice: 0.08–0.16, so hits sit in a room instead of on glass.
- Master: `volume × 0.7`. The bed has its own gain under the same master.

## The voices

Every voice is built from four primitives: `hit` (pitched body with a 2 ms
attack and exponential decay), `tick` (2–8 ms filtered noise transient),
`thud` (sub sine sweep), `air` (longer band-passed noise). All scheduling uses
`ctx.currentTime`; no `setTimeout`.

| Voice | Layers | Character |
|---|---|---|
| `ui` | sine 1250→950, 45 ms; tiny lowpassed tick | a switch, not a beep |
| `print` | band-passed paper 2.2 kHz; mechanical square 320→180, lowpassed; sub thud 110→48; quieter second paper layer +35 ms, panned right | money going through a press |
| `confirm` | two marimba-ish plucks (sine + quiet octave partial), 660 then 990 at +90 ms, both with reverb | something landed |
| `refuse` | wooden triangle 180→120 through a 700 Hz lowpass; soft noise thud | a dull "no" |
| `alarm` | vibrato triangle 420→300, 0.6 s; sub swell 70 Hz | a siren heard through a wall |
| `phase` | lowpass-swept saw 300→1800→500; sub 60; slow noise swell | the ground shifts |

Throttle: max one `ui` per 35 ms, one `print` per 60 ms, so a fast tapper does
not stack into noise. Other voices are not throttled.

## The bed

Four quiet layers, faded in over 4 s:

1. sub sine 55 Hz, amplitude breathing at 0.06 Hz;
2. two detuned saws (110 / 110.4 Hz) through a 300 Hz lowpass whose cutoff
   drifts at 0.03 Hz;
3. band-passed room noise at 900 Hz, slowly wandering;
4. a distant, filtered fifth that swells every ~17 s.

Stings from `print` and `phase` duck the bed to 30% for 400 ms and release,
so the important sound wins without the bed disappearing.

## Constraints

- No audio files; no new dependency.
- All calls are no-ops where `AudioContext` is missing (jsdom, old browsers).
- `settings.sound`, `settings.music`, `settings.volume` keep their meanings;
  turning sound off must silence everything including the bed.
- No work on the main thread per frame.
- iOS: the context is created/resumed inside the gesture that triggers it.

## Verification

- A fake `AudioContext` in `sound.test.ts` records every node and asserts each
  source is started and stopped, that voices layer (≥ 2 sources for `print`),
  and that the throttle suppresses a double `ui`.
- Existing no-throw tests stay.
- Real-browser check: play each event on a phone-sized viewport, confirm no
  console errors and that the bed starts with a run and stops at an ending.
- Listening is the final judge; the numbers only prove it is wired.

## Left to the builder

- Exact levels per layer, tuned by ear on a phone speaker first, headphones
  second.
- Whether the distant fifth in the bed is worth keeping (it costs one
  oscillator and a slow envelope).
- The reverb impulse's exact length and damping.
