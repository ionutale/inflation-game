# Inflation Game — Globe Shell Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A portrait SvelteKit app that renders a rotatable, zoomable globe of every country in the game, where tapping anywhere near a country selects it and shows its name, region and tier.

**Architecture:** A pure geometry layer (`src/lib/render/`) wraps `d3-geo`'s orthographic projection and owns all gesture maths; a thin canvas renderer draws countries and an offscreen ID buffer for hit testing; a Svelte page owns the canvas element and the DOM panel. No simulation runs in this plan — the point is to prove the map is fun to touch before any economy code exists.

**Tech Stack:** SvelteKit 3 + Svelte 5 (runes), TypeScript, Vite 8, `d3-geo`, `world-atlas` + `topojson-client`, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-20-inflation-game-design.md` (§9.2 globe, §10.2 structure, §10.5 performance)

---

## Global Constraints

- **Portrait first.** Reference viewport 390×844; must work at 360×640. No horizontal scrolling, ever.
- **Tap targets ≥ 44 CSS px** at every zoom level, including snap-assisted taps on small countries.
- **Client-only.** `ssr = false`, `prerender = false` in `src/routes/+layout.ts`; `adapter({ fallback: '200.html' })` inside the `sveltekit()` plugin in `vite.config.ts`; **no `svelte.config.js`**.
- **No `$lib` alias and no `#lib` alias.** SvelteKit 3 removed `$lib`; this project uses relative imports everywhere, including tests.
- **`pnpm` only**, Node ≥ 24.
- **No CDN.** Fonts via Fontsource, geometry via bundled packages. No network requests at runtime.
- **First load < 400 KB gzipped.**
- **No backend, no `localStorage` in this plan.**
- **English only**, no string concatenation for user-facing copy.
- `prefers-reduced-motion` disables camera animation.
- Copy rule: punch at institutions and euphemisms, never at peoples or named living individuals.

## Review Focus

These are the input classes the spec leaves implicit and a person will absolutely hit. Each one has a test pinned in the task that owns the code.

1. **Tapping ocean / empty space.** A reasonable person expects the selection to clear, not to keep the last country or crash. → Task 7.
2. **Tapping a country on the horizon.** Half its geometry is occluded; the user expects either selection or a sensible snap, never a country that has rotated to the back. → Task 7.
3. **Tapping a country smaller than a fingertip at 1× zoom** (Luxembourg, Singapore-scale). Expect the nearest country inside 24 px, never a dead tap. → Task 6.
4. **Rapid taps or a second tap while the camera is flying to a country.** Expect the flight to cancel cleanly and rotation to stay finite (no `NaN`, no spin). → Task 8.
5. **Resize, phone rotation, or a `devicePixelRatio` of 3 mid-drag.** Expect the canvas to re-fit without stretching the world or losing the gesture. → Task 5.

---

### Task 1: Project skeleton and test harness

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `.gitignore`, `src/app.html`, `src/app.css`, `src/routes/+layout.ts`, `src/routes/+page.svelte`, `src/test/setup.ts`, `src/routes/page.test.ts`
- Keep: `docs/` (already committed)

**Interfaces:**
- Consumes: nothing.
- Produces: `pnpm dev`, `pnpm test`, `pnpm check`, `pnpm test:e2e`; vitest picks up `src/**/*.test.ts`; jsdom has a `localStorage` stub.

- [ ] **Step 1: Write `package.json`**

```json
{
	"name": "inflation-game",
	"private": true,
	"version": "0.1.0",
	"type": "module",
	"packageManager": "pnpm@12.6.0",
	"engines": { "node": ">=24" },
	"scripts": {
		"dev": "vite dev --host 0.0.0.0 --port 5221",
		"build": "vite build",
		"preview": "vite preview --host 0.0.0.0 --port 5221",
		"check": "svelte-kit sync && svelte-check --tsconfig ./tsconfig.json",
		"test": "vitest run",
		"test:e2e": "pnpm build && playwright test",
		"size": "node scripts/check-bundle.mjs",
		"format": "prettier --write ."
	},
	"dependencies": {
		"@fontsource/ibm-plex-mono": "^5.3.0",
		"@fontsource/inter": "^5.3.0",
		"d3-geo": "^3.1.1",
		"topojson-client": "^3.1.0",
		"world-atlas": "^3.0.1"
	},
	"devDependencies": {
		"@axe-core/playwright": "^4.14.0",
		"@playwright/test": "^1.65.1",
		"@sveltejs/adapter-static": "^4.0.1",
		"@sveltejs/kit": "^3.2.0",
		"@sveltejs/vite-plugin-svelte": "^7.3.1",
		"@testing-library/jest-dom": "^7.0.1",
		"@testing-library/svelte": "^5.4.2",
		"@testing-library/user-event": "^14.6.10",
		"@types/d3-geo": "^3.1.0",
		"@types/node": "^26.6.6",
		"@types/topojson-client": "^3.1.5",
		"jsdom": "^31.0.1",
		"prettier": "^3.10.1",
		"prettier-plugin-svelte": "^4.1.1",
		"svelte": "^5.57.3",
		"svelte-check": "^4.7.8",
		"typescript": "^6.0.3",
		"vite": "^8.3.8",
		"vitest": "^5.1.0"
	}
}
```

- [ ] **Step 2: Write `vite.config.ts`**

`test.environment: 'jsdom'`, `globals: true`, `setupFiles: ['./src/test/setup.ts']`, `include: ['src/**/*.test.ts']`, and `plugins: [sveltekit(), svelteTesting()]`. Wrap the SvelteKit plugin with `adapter({ fallback: '200.html' })` exactly as `century/vite.config.ts` does, minus the PWA wrapper (PWA is a later plan).

- [ ] **Step 3: Write `tsconfig.json`, `src/app.html`, `src/app.css`, `src/routes/+layout.ts`, `src/test/setup.ts`**

`tsconfig.json` extends `"$app/tsconfig"` with `strict: true`, `moduleResolution: "bundler"`, and `types: ["$app/types", "vitest/globals", "node"]`. `app.html` uses `viewport-fit=cover`, `theme-color` `#0d1117`. `+layout.ts` is exactly `export const ssr = false;` and `export const prerender = false;`. `src/test/setup.ts` is `century/src/test/setup.ts` verbatim (MemoryStorage fallback). `app.css` sets the three palettes from spec §9.4 as CSS custom properties (`--ground: #0d1117`, `--ember: #c9663a`, `--credit: #4d9b6b`, `--paper: #f4f1ea`), imports the **latin subsets only** — `@fontsource/ibm-plex-mono/latin-400.css`, `latin-600.css`, `@fontsource/inter/latin-400.css`, `latin-600.css` — and sets `html, body { height: 100%; margin: 0; background: var(--ground); color: #e6edf3; }`. Importing the non-`latin` files pulls Cyrillic and Greek subsets and will blow the bundle budget.

- [ ] **Step 4: Write the failing page test**

`src/routes/page.test.ts`:

```ts
import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Page from './+page.svelte';

describe('page', () => {
	it('renders the globe surface', () => {
		render(Page);
		expect(screen.getByTestId('globe-canvas')).toBeInTheDocument();
	});
});
```

- [ ] **Step 5: Run it and watch it fail**

Run: `pnpm test src/routes/page.test.ts`
Expected: FAIL — `src/routes/+page.svelte` does not exist.

- [ ] **Step 6: Write the minimal page**

`src/routes/+page.svelte` renders `<canvas data-testid="globe-canvas" aria-label="World map"></canvas>` filling the viewport (`position: fixed; inset: 0; width: 100%; height: 100%`).

- [ ] **Step 7: Run tests, type check, install**

Run: `pnpm install && pnpm test && pnpm check`
Expected: 1 passed; `svelte-check` reports 0 errors.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: scaffold SvelteKit 3 app with canvas page"
```

---

### Task 2: Country content and geometry parity

**Files:**
- Create: `src/lib/game/content/countries.ts`, `src/lib/game/content/countries.test.ts`, `src/lib/render/geometry.ts`, `src/lib/render/geometry.test.ts`

**Interfaces:**
- Consumes: `world-atlas` + `topojson-client`.
- Produces:
  - `export type Region = 'americas' | 'europe' | 'africa' | 'asia' | 'oceania'`
  - `export interface CountryRow { name: string; region: Region; tier: 1 | 2 | 3 }`
  - `export const COUNTRIES: readonly CountryRow[]`
  - `export interface CountryGeometry { name: string; rings: [number, number][][] }`
  - `export async function loadGeometry(): Promise<CountryGeometry[]>`

- [ ] **Step 1: Write the failing parity test**

`src/lib/render/geometry.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { COUNTRIES } from '../game/content/countries';
import { loadGeometry } from './geometry';

describe('geometry', () => {
	it('has one geometry per country row and no Antarctica', async () => {
		const geometry = await loadGeometry();
		const names = geometry.map((g) => g.name).sort();
		expect(names).toEqual(COUNTRIES.map((c) => c.name).sort());
		expect(names).not.toContain('Antarctica');
	});

	it('produces closed rings with at least three points in lon/lat range', async () => {
		for (const country of await loadGeometry()) {
			expect(country.rings.length).toBeGreaterThan(0);
			for (const ring of country.rings) {
				expect(ring.length).toBeGreaterThanOrEqual(3);
				for (const [lon, lat] of ring) {
					expect(lon).toBeGreaterThanOrEqual(-180);
					expect(lon).toBeLessThanOrEqual(180);
					expect(lat).toBeGreaterThanOrEqual(-90);
					expect(lat).toBeLessThanOrEqual(90);
				}
			}
		}
	});
});
```

- [ ] **Step 2: Run it and watch it fail**

Run: `pnpm test src/lib/render/geometry.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Write `countries.ts`**

`COUNTRIES` is the feature list of `world-atlas/countries-110m.json` minus `Antarctica`, one row per country, in the same spelling the TopoJSON uses (the TopoJSON name is the primary key — do not "fix" spellings, the parity test compares exact strings). Every row gets a `region` and a `tier`. `tier: 1` is exactly these twelve names and no others: `United States of America`, `China`, `Germany`, `Japan`, `India`, `United Kingdom`, `France`, `Brazil`, `Italy`, `Canada`, `Switzerland`, `Turkey`. Everything else is `tier: 2` or `tier: 3` at the implementer's judgement (EU members and large emerging economies = 2, the rest = 3).

Determine the exact name list with:

```bash
node -e "const t=require('./node_modules/world-atlas/countries-110m.json');console.log(Object.values(t.objects.countries.geometries).map(g=>g.properties.name).sort().join('\n'))"
```

- [ ] **Step 4: Write `countries.test.ts`**

```ts
import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './countries';

const TIER_1 = [
	'United States of America', 'China', 'Germany', 'Japan', 'India', 'United Kingdom',
	'France', 'Brazil', 'Italy', 'Canada', 'Switzerland', 'Turkey'
];

describe('country rows', () => {
	it('has unique names', () => {
		expect(new Set(COUNTRIES.map((c) => c.name)).size).toBe(COUNTRIES.length);
	});

	it('has exactly the twelve tier 1 economies', () => {
		expect(COUNTRIES.filter((c) => c.tier === 1).map((c) => c.name).sort()).toEqual([...TIER_1].sort());
	});

	it('assigns every country a region and a tier', () => {
		for (const c of COUNTRIES) {
			expect(['americas', 'europe', 'africa', 'asia', 'oceania']).toContain(c.region);
			expect([1, 2, 3]).toContain(c.tier);
		}
	});
});
```

- [ ] **Step 5: Write `geometry.ts`**

Use `topojson.feature(topology, topology.objects.countries)` then convert each `Polygon | MultiPolygon` into `rings`. Normalise: a `Polygon` becomes one entry in `rings`; a `MultiPolygon` becomes one entry per polygon's exterior ring (interior holes are dropped — at 110m they are noise at portrait size, and dropping them keeps the ID buffer simple). Filter out `Antarctica`.

- [ ] **Step 6: Run tests and type check**

Run: `pnpm test src/lib/render/geometry.test.ts src/lib/game/content/countries.test.ts && pnpm check`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: country rows and bundled geometry with parity test"
```

---

### Task 3: Projection and view state

**Files:**
- Create: `src/lib/render/projection.ts`, `src/lib/render/projection.test.ts`

**Interfaces:**
- Consumes: `d3-geo`, `CountryGeometry` from Task 2.
- Produces:

```ts
export interface Rotation { lambda: number; phi: number }
export interface View { rotation: Rotation; zoom: number; width: number; height: number }

export const MIN_ZOOM: 1;
export const MAX_ZOOM: 8;

export function createProjection(view: View): GeoProjection;
export function clampView(view: View): View;
export function projectPoint(view: View, lonLat: [number, number]): { x: number; y: number; visible: boolean };
export function countryPath(view: View, geometry: CountryGeometry): Path2D;
export function countryCentroid(view: View, geometry: CountryGeometry): { x: number; y: number };
```

- [ ] **Step 1: Write the failing projection tests**

```ts
import { describe, expect, it } from 'vitest';
import { clampView, countryCentroid, projectPoint, type View } from './projection';
import { loadGeometry } from './geometry';

const view = (over: Partial<View> = {}): View => ({
	rotation: { lambda: 0, phi: 0 }, zoom: 1, width: 390, height: 844, ...over
});

describe('projection', () => {
	it('puts the centre of the view at the middle of the canvas', () => {
		const p = projectPoint(view(), [0, 0]);
		expect(p.visible).toBe(true);
		expect(p.x).toBeCloseTo(195, 0);
		expect(p.y).toBeCloseTo(422, 0);
	});

	it('hides points on the far side of the sphere', () => {
		expect(projectPoint(view(), [180, 0]).visible).toBe(false);
	});

	it('clamps zoom and latitude', () => {
		expect(clampView(view({ zoom: 40 })).zoom).toBe(8);
		expect(clampView(view({ zoom: 0 })).zoom).toBe(1);
		expect(clampView(view({ rotation: { lambda: 0, phi: 120 } })).rotation.phi).toBe(85);
		expect(clampView(view({ rotation: { lambda: 0, phi: -120 } })).rotation.phi).toBe(-85);
	});

	it('keeps longitudes finite when spun many times', () => {
		const spun = clampView(view({ rotation: { lambda: 1000, phi: 0 } }));
		expect(Number.isFinite(spun.rotation.lambda)).toBe(true);
	});

	it('projects a known country near where it belongs', async () => {
		const geometry = (await loadGeometry()).find((g) => g.name === 'Brazil')!;
		const c = countryCentroid(view({ rotation: { lambda: 50, phi: -10 } }), geometry);
		expect(c.x).toBeGreaterThan(150);
		expect(c.x).toBeLessThan(250);
		expect(c.y).toBeGreaterThan(350);
		expect(c.y).toBeLessThan(520);
	});
});
```

- [ ] **Step 2: Run and watch it fail**

Run: `pnpm test src/lib/render/projection.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `projection.ts`**

`createProjection` builds `geoOrthographic()` with `rotate([lambda, phi])`, `translate([width / 2, height / 2])`, and a radius of `Math.min(width, height) * 0.37 * zoom` (the 0.37 keeps the 0.74-diameter globe from the mockup at zoom 1). `projectPoint` runs the raw point through the projection and reports `visible` via `geoDistance([lon, lat], [-lambda, -phi]) < Math.PI / 2`. `countryPath` builds a `Path2D` at DPR 1 (callers scale the context) and adds every ring. `countryCentroid` projects `geoCentroid` of the country's outline; when the centroid is not visible it returns the centroid projected anyway so hit-snapping still has a target. `clampView` wraps `lambda` with a modulo into `[-180, 180]` using a formula that never returns `-0` or `NaN`, and clamps `phi` to `±85`.

- [ ] **Step 4: Run tests**

Run: `pnpm test src/lib/render/projection.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: orthographic projection with clamping"
```

---

### Task 4: Gesture reducer

**Files:**
- Create: `src/lib/render/gestures.ts`, `src/lib/render/gestures.test.ts`

**Interfaces:**
- Consumes: `View`, `clampView`, `MIN_ZOOM`, `MAX_ZOOM` from Task 3.
- Produces:

```ts
export interface Pointer { id: number; x: number; y: number }
export type GestureKind = 'start' | 'move' | 'end';
export interface GestureState { pointers: Pointer[]; view: View }

export function beginGesture(state: GestureState, p: Pointer): GestureState;
export function moveGesture(state: GestureState, p: Pointer): GestureState;
export function endGesture(state: GestureState, p: Pointer): GestureState;
export function tapDistance(a: Pointer, b: Pointer): number;
```

- [ ] **Step 1: Write the failing gesture tests**

```ts
import { describe, expect, it } from 'vitest';
import { beginGesture, endGesture, moveGesture, tapDistance } from './gestures';
import type { View } from './projection';

const view = (): View => ({ rotation: { lambda: 0, phi: 0 }, zoom: 1, width: 390, height: 844 });
const p = (id: number, x: number, y: number) => ({ id, x, y });

describe('gestures', () => {
	it('rotates when one finger drags right', () => {
		let s = beginGesture({ pointers: [], view: view() }, p(1, 100, 400));
		s = moveGesture(s, p(1, 160, 400));
		expect(s.view.rotation.lambda).toBeGreaterThan(0);
		expect(s.view.rotation.phi).toBeCloseTo(0, 5);
	});

	it('rotates latitude when one finger drags down, without flipping past the pole', () => {
		let s = beginGesture({ pointers: [], view: view() }, p(1, 100, 400));
		s = moveGesture(s, p(1, 100, 5000));
		expect(s.view.rotation.phi).toBeLessThan(0);
		expect(Math.abs(s.view.rotation.phi)).toBeLessThanOrEqual(85);
	});

	it('scales rotation with zoom so the globe tracks the finger', () => {
		const drag = (zoom: number) => {
			let s = beginGesture({ pointers: [], view: { ...view(), zoom } }, p(1, 100, 400));
			s = moveGesture(s, p(1, 120, 400));
			return s.view.rotation.lambda;
		};
		expect(drag(4)).toBeLessThan(drag(1));
	});

	it('zooms in when two fingers spread', () => {
		let s = beginGesture({ pointers: [], view: view() }, p(1, 150, 400));
		s = beginGesture(s, p(2, 250, 400));
		s = moveGesture(s, p(1, 100, 400));
		s = moveGesture(s, p(2, 300, 400));
		expect(s.view.zoom).toBeGreaterThan(1);
	});

	it('never zooms past the limits', () => {
		let s = beginGesture({ pointers: [], view: view() }, p(1, 150, 400));
		s = beginGesture(s, p(2, 250, 400));
		s = moveGesture(s, p(1, -9000, 400));
		s = moveGesture(s, p(2, 9000, 400));
		expect(s.view.zoom).toBeLessThanOrEqual(8);
	});

	it('forgets a lifted pointer without losing the other', () => {
		let s = beginGesture({ pointers: [], view: view() }, p(1, 150, 400));
		s = beginGesture(s, p(2, 250, 400));
		s = endGesture(s, p(1, 150, 400));
		expect(s.pointers).toHaveLength(1);
		expect(s.pointers[0].id).toBe(2);
	});

	it('measures tap distance', () => {
		expect(tapDistance(p(1, 0, 0), p(1, 3, 4))).toBe(5);
	});
});
```

- [ ] **Step 2: Run and watch it fail**

Run: `pnpm test src/lib/render/gestures.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `gestures.ts`**

One-finger drag: `λ += (dx / radius) * (180 / zoom)`, `φ -= (dy / radius) * (180 / zoom)`, where `radius = Math.min(width, height) * 0.37 * zoom`. Two-finger: zoom multiplies by `currentDistance / previousDistance` from the first move after the second finger lands; the midpoint drag rotates with the same one-finger formula. Every result passes through `clampView`. `endGesture` removes by id and clears all pointers when fewer than one remain.

- [ ] **Step 4: Run tests**

Run: `pnpm test src/lib/render/gestures.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: pointer gesture reducer for rotate and pinch zoom"
```

---

### Task 5: Canvas renderer

**Files:**
- Create: `src/lib/render/globe.ts`, `src/lib/render/globe.test.ts`, `src/lib/render/heat.ts`, `src/lib/render/heat.test.ts`

**Interfaces:**
- Consumes: `createProjection`, `countryPath`, `View`; `CountryGeometry[]`.
- Produces:

```ts
export interface GlobeOptions { canvas: HTMLCanvasElement; geometry: CountryGeometry[] }
export interface Globe {
	resize(width: number, height: number, dpr: number): void;
	draw(view: View, selection: string | null): void;
	destroy(): void;
}
export function createGlobe(options: GlobeOptions): Globe;

export type Heat = 0 | 1 | 2 | 3;
export function heatColor(heat: Heat): string;
export function heatEdge(heat: Heat): string;
```

- [ ] **Step 1: Write the failing heat tests**

```ts
import { describe, expect, it } from 'vitest';
import { heatColor, heatEdge } from './heat';

describe('heat', () => {
	it('maps each level to a distinct colour', () => {
		const colors = [0, 1, 2, 3].map((h) => heatColor(h as 0 | 1 | 2 | 3));
		expect(new Set(colors).size).toBe(4);
	});

	it('raises a visible edge for every level above calm', () => {
		expect(heatEdge(0)).not.toBe(heatEdge(1));
		expect(heatEdge(3)).toMatch(/^#/);
	});
});
```

- [ ] **Step 2: Run and watch it fail**

Run: `pnpm test src/lib/render/heat.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `heat.ts`**

Four ramp steps between slate `#26323d` (calm) and ember `#c9663a` (acute), with edges from `#0d1117` to `#f6c9a8`.

- [ ] **Step 4: Implement `globe.ts` and the resize test**

`createGlobe` sizes the backing store to `width * dpr` and sets `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)`, so every later coordinate is CSS pixels. `draw` clears, draws a radial-gradient sphere (`#1e2b37` → `#0a0f14`), strokes a graticule, fills each country via `countryPath`, then strokes the selection with a 2px `#f6c9a8` ring. `resize` is idempotent and does not throw when called twice with the same size.

```ts
it('keeps the canvas backing store aligned with dpr on resize', () => {
	const canvas = document.createElement('canvas');
	const globe = createGlobe({ canvas, geometry: [] });
	globe.resize(390, 844, 3);
	expect(canvas.width).toBe(1170);
	expect(canvas.height).toBe(2532);
	globe.resize(390, 844, 3);
	expect(canvas.width).toBe(1170);
});
```

- [ ] **Step 5: Wire the page to draw once on mount**

`src/routes/+page.svelte` creates the globe in an `$effect`, calls `resize` from a `ResizeObserver`, redraws on view change, and exposes `data-testid="globe-canvas"`. No gestures yet.

- [ ] **Step 6: Run tests and type check**

Run: `pnpm test && pnpm check`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "feat: canvas globe renderer with heat ramp"
```

---

### Task 6: Hit testing with an ID buffer

**Files:**
- Create: `src/lib/render/hit-test.ts`, `src/lib/render/hit-test.test.ts`

**Interfaces:**
- Consumes: `createProjection`, `countryPath`, `countryCentroid`, `View`, `CountryGeometry[]`.
- Produces:

```ts
export const SNAP_RADIUS_PX = 24;

export function idColor(index: number): string;
export function colorId(r: number, g: number, b: number): number | null;
export function pickCountry(
	view: View,
	tap: { x: number; y: number },
	geometry: CountryGeometry[]
): string | null;
```

- [ ] **Step 1: Write the failing encoding tests**

```ts
import { colorId, idColor, pickCountry, SNAP_RADIUS_PX } from './hit-test';
import { loadGeometry } from './geometry';
import type { View } from './projection';
import { describe, expect, it } from 'vitest';

const view = (over: Partial<View> = {}): View => ({
	rotation: { lambda: 0, phi: 0 }, zoom: 1, width: 390, height: 844, ...over
});

describe('id buffer', () => {
	it('round-trips ids through colour', () => {
		for (const i of [0, 1, 7, 176]) {
			const c = idColor(i);
			const [r, g, b] = c.match(/\d+/g)!.map(Number);
			expect(colorId(r, g, b)).toBe(i);
		}
	});

	it('never encodes a reserved colour', () => {
		for (let i = 0; i < 300; i++) expect(idColor(i)).not.toBe('rgb(0,0,0)');
	});

	it('treats transparent pixels as a miss', () => {
		expect(colorId(0, 0, 0)).toBeNull();
	});
});
```

- [ ] **Step 2: Run and watch it fail**

Run: `pnpm test src/lib/render/hit-test.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `hit-test.ts`**

`idColor(index)` encodes `index + 1` into `r = (n >> 16) & 255`, `g = (n >> 8) & 255`, `b = n & 255` and returns `rgb(...)`, so index 0 is `rgb(0,0,1)` and never black. The offscreen buffer is created lazily at the view's CSS size, `willReadFrequently: true`, drawn with the same `countryPath` calls, and sampled with `getImageData(x, y, 1, 1)`. `pickCountry` first checks the exact pixel; if it is transparent it scans a ring of 8 sample points at `SNAP_RADIUS_PX`, then falls back to the nearest country centroid within `SNAP_RADIUS_PX`, returning `null` beyond that.

- [ ] **Step 4: Write the behaviour tests**

```ts
it('selects the country under a tap', async () => {
	const geometry = await loadGeometry();
	const v = view({ rotation: { lambda: 55, phi: -12 } });
	const brazil = geometry.find((g) => g.name === 'Brazil')!;
	const c = countryCentroid(v, brazil);
	expect(pickCountry(v, c, geometry)).toBe('Brazil');
});

it('returns null for ocean far from land', async () => {
	const geometry = await loadGeometry();
	const v = view({ rotation: { lambda: 160, phi: 0 } });
	expect(pickCountry(v, { x: 195, y: 422 }, geometry)).toBeNull();
});

it('snaps a near miss to a small country', async () => {
	const geometry = await loadGeometry();
	const v = view({ rotation: { lambda: -10, phi: 50 } });
	const lux = geometry.find((g) => g.name === 'Luxembourg');
	expect(lux).toBeDefined();
	const c = countryCentroid(v, lux!);
	expect(pickCountry(v, { x: c.x + 12, y: c.y }, geometry)).toBe('Luxembourg');
});
```

*(If `Luxembourg` is absent from the 110m feature set, substitute the smallest European country the parity list contains.)*

- [ ] **Step 5: Run tests**

Run: `pnpm test src/lib/render/hit-test.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "feat: exact country hit testing via offscreen id buffer"
```

---

### Task 7: Camera flight and nearest-country selection

**Files:**
- Create: `src/lib/render/camera.ts`, `src/lib/render/camera.test.ts`

**Interfaces:**
- Consumes: `View`, `Rotation`, `CountryGeometry`, `countryCentroid`.
- Produces:

```ts
export const FLIGHT_MS: 450;

export function flyTo(
	from: View,
	target: { country: CountryGeometry; zoom: number },
	progress: number
): View;

export function targetRotationFor(geometry: CountryGeometry): Rotation;
```

- [ ] **Step 1: Write the failing camera tests**

```ts
import { describe, expect, it } from 'vitest';
import { flyTo, targetRotationFor } from './camera';
import { loadGeometry } from './geometry';
import type { View } from './projection';

const view: View = { rotation: { lambda: 0, phi: 0 }, zoom: 1, width: 390, height: 844 };

describe('camera', () => {
	it('lands exactly on the target at progress 1', async () => {
		const argentina = (await loadGeometry()).find((g) => g.name === 'Argentina')!;
		const end = flyTo(view, { country: argentina, zoom: 2.6 }, 1);
		const expected = targetRotationFor(argentina);
		expect(end.rotation.lambda).toBeCloseTo(expected.lambda, 5);
		expect(end.rotation.phi).toBeCloseTo(expected.phi, 5);
		expect(end.zoom).toBeCloseTo(2.6, 5);
	});

	it('starts exactly at the current view', async () => {
		const argentina = (await loadGeometry()).find((g) => g.name === 'Argentina')!;
		expect(flyTo(view, { country: argentina, zoom: 2.6 }, 0).rotation).toEqual(view.rotation);
	});

	it('takes the short way around the globe', async () => {
		const chile = (await loadGeometry()).find((g) => g.name === 'Chile')!;
		const from: View = { ...view, rotation: { lambda: 170, phi: 0 } };
		const mid = flyTo(from, { country: chile, zoom: 2.6 }, 0.5);
		expect(Math.abs(mid.rotation.lambda)).toBeLessThan(180);
		expect(Number.isFinite(mid.rotation.lambda)).toBe(true);
	});
});
```

- [ ] **Step 2: Run and watch it fail**

Run: `pnpm test src/lib/render/camera.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `camera.ts`**

`targetRotationFor` is `{ lambda: -centroid[0], phi: -centroid[1] }` from `geoCentroid`. `flyTo` uses ease-out cubic on `progress` clamped to `[0, 1]`, interpolates longitude through the shortest signed delta (normalise to `(-180, 180]`), interpolates latitude and zoom linearly, then returns `clampView(...)`.

- [ ] **Step 4: Run tests**

Run: `pnpm test src/lib/render/camera.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "feat: shortest-path camera flight to a country"
```

---

### Task 8: Tap-to-select wiring in the page

**Files:**
- Modify: `src/routes/+page.svelte`, `src/routes/page.test.ts`
- Create: `src/lib/ui/CountryStub.svelte`, `src/lib/ui/CountryStub.test.ts`

**Interfaces:**
- Consumes: everything above.
- Produces: `CountryStub` props `{ name: string; region: Region; tier: 1 | 2 | 3; onclose: () => void }`; `data-testid` values `country-stub`, `country-name`, `country-region`, `country-tier`, `country-close`.

- [ ] **Step 1: Write the failing component test**

```ts
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import CountryStub from './CountryStub.svelte';

describe('CountryStub', () => {
	it('shows the selected country and clears it on close', async () => {
		const onclose = vi.fn();
		render(CountryStub, { name: 'Argentina', region: 'americas', tier: 1, onclose });
		expect(screen.getByTestId('country-name')).toHaveTextContent('Argentina');
		expect(screen.getByTestId('country-region')).toHaveTextContent('americas');
		await userEvent.click(screen.getByTestId('country-close'));
		expect(onclose).toHaveBeenCalledOnce();
	});
});
```

- [ ] **Step 2: Run and watch it fail**

Run: `pnpm test src/lib/ui/CountryStub.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `CountryStub.svelte`**

A bottom-anchored panel (`position: fixed; bottom: 0; left: 0; right: 0; min-height: 12%`) with the country name in 600-weight Inter, region and tier in mono, and a close button with `aria-label="Close country panel"`. Minimum hit size on the close button is 44×44 CSS px.

- [ ] **Step 4: Wire selection into the page**

On `pointerup` where the pointer moved less than 8 px and no second pointer touched: call `pickCountry`; on a hit, set `selected`, start a `requestAnimationFrame` flight to `{ country, zoom: 2.6 }` for `FLIGHT_MS`, and render `CountryStub`. A tap that returns `null` sets `selected = null` and does not move the camera. Tapping the canvas while a flight is running cancels the flight by storing the flight's `cancel` flag and starting the new selection from the current interpolated view.

- [ ] **Step 5: Write the page test additions**

```ts
import { render, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import Page from './+page.svelte';

it('clears the panel when the tap misses land', async () => {
	render(Page);
	// The hook is installed whenever `?test=1` is present OR vitest is running,
	// so this works in jsdom without touching `location`.
	const w = window as unknown as {
		__print?: { select: (name: string | null) => void; selected: () => string | null };
	};
	w.__print!.select('Argentina');
	await tick();
	expect(screen.getByTestId('country-stub')).toBeInTheDocument();
	w.__print!.select(null);
	await tick();
	expect(screen.queryByTestId('country-stub')).not.toBeInTheDocument();
});
```

- [ ] **Step 6: Add the test hook**

`src/lib/test-hook.ts` exports `installTestHook(api)` which assigns `window.__print = api` when `location.search.includes('test=1') || import.meta.env.MODE === 'test'`. The page publishes `select`, `selected`, `zoomTo` and `projectCountry(name)` (screen centroid of a country in the current view) — the same shape `century` uses for `window.__century`.

- [ ] **Step 7: Run tests and type check**

Run: `pnpm test && pnpm check`
Expected: all pass.

- [ ] **Step 8: Commit**

```bash
git add -A
git commit -m "feat: tap a country to select it and fly the camera to it"
```

---

### Task 9: End-to-end proof on a phone viewport

**Files:**
- Create: `e2e/globe.spec.ts`, `playwright.config.ts`, `scripts/check-bundle.mjs`
- Modify: `package.json` (already has `test:e2e`)

**Interfaces:**
- Consumes: `window.__print` hook from Task 8.
- Produces: a green e2e suite and a bundle budget gate.

- [ ] **Step 1: Write `playwright.config.ts`**

Copy `century/playwright.config.ts` verbatim, with two additions to `use`: **`hasTouch: true`** and **`isMobile: true`** — `page.touchscreen.tap()` throws without `hasTouch`, and this whole suite is thumb-driven. Keep `viewport { width: 390, height: 844 }`, `deviceScaleFactor: 2`, `baseURL http://127.0.0.1:4173`, and the strict-port preview server.

- [ ] **Step 2: Write the failing e2e spec**

```ts
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('tap a country, then tap the ocean', async ({ page }) => {
	await page.goto('/?test=1');
	const brazil = await page.evaluate(() => window.__print!.projectCountry('Brazil'));
	await page.touchscreen.tap(brazil.x, brazil.y);
	await expect(page.getByTestId('country-name')).toHaveText('Brazil');
	await page.touchscreen.tap(8, 8);
	await expect(page.getByTestId('country-stub')).toHaveCount(0);
});

test('pinch zoom keeps countries tappable', async ({ page }) => {
	await page.goto('/?test=1');
	await page.evaluate(() => window.__print!.zoomTo(3));
	await page.waitForTimeout(100);
	const argentina = await page.evaluate(() => window.__print!.projectCountry('Argentina'));
	await page.touchscreen.tap(argentina.x, argentina.y);
	await expect(page.getByTestId('country-name')).toHaveText('Argentina');
});

test('no console errors and no accessibility violations', async ({ page }) => {
	const errors: string[] = [];
	page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
	page.on('pageerror', (e) => errors.push(String(e)));
	await page.goto('/?test=1');
	const results = await new AxeBuilder({ page }).analyze();
	expect(results.violations).toEqual([]);
	expect(errors).toEqual([]);
});
```

- [ ] **Step 3: Run it and watch it fail**

Run: `pnpm test:e2e`
Expected: FAIL — `window.__print.zoomTo` is not a function.

- [ ] **Step 4: Add `zoomTo` and fix until green**

Add `zoomTo(zoom: number)` to the test hook (sets the view and redraws). Run `pnpm test:e2e` until all three pass.

- [ ] **Step 5: Add the bundle gate**

`scripts/check-bundle.mjs` walks `build/client`, gzips every `.js`/`.css`/`.woff2` it finds, sums them, and exits 1 with the total if it exceeds 400 × 1024 bytes. Wire it as `pnpm size` and add it to `test:e2e` after the Playwright run.

- [ ] **Step 6: Run everything**

Run: `pnpm check && pnpm test && pnpm size && pnpm test:e2e`
Expected: all green, total gzipped under 400 KB.

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "test: e2e globe interaction, a11y check, bundle budget"
```

---

## Done when

- `pnpm dev` on a phone over the tailnet shows a globe in portrait that you can spin with one thumb and pinch to zoom.
- Tapping anywhere near any country selects it, the camera flies to it, and the panel shows its name, region and tier.
- Tapping ocean clears the panel and does not move the camera.
- `pnpm check`, `pnpm test`, `pnpm size` and `pnpm test:e2e` are green.

## What this plan deliberately does not include

The simulation (`game/tick.ts`, economy, spread), the bottom sheet's full dossier, the evolution overlay, country stats beyond name/region/tier, PWA/offline, and persistence. Those are plans 2 and 3, and they depend on the interfaces this plan fixes.
