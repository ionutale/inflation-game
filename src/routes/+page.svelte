<script lang="ts">
	import { onMount } from 'svelte';
	import { COUNTRIES, type CountryRow } from '../lib/game/content/countries';
	import { FLIGHT_MS, flyTo } from '../lib/render/camera';
	import {
		beginGesture,
		endGesture,
		flingVelocity,
		MOMENTUM_STOP,
		moveGesture,
		stepMomentum,
		type GestureState,
		type Velocity
	} from '../lib/render/gestures';
	import { loadGeometry, type CountryGeometry } from '../lib/render/geometry';
	import { createGlobe, type Globe } from '../lib/render/globe';
	import { pickCountry } from '../lib/render/hit-test';
	import { heatFor } from '../lib/render/heat';
	import { clampView, countryCentroid, type View } from '../lib/render/projection';
	import { installTestHook } from '../lib/test-hook';
	import { GameStore } from '../lib/stores/game.svelte';
	import Hud from '../lib/ui/Hud.svelte';
	import Dossier from '../lib/ui/Dossier.svelte';
	import Ending from '../lib/ui/Ending.svelte';
	import Evolution from '../lib/ui/Evolution.svelte';
	import Start from '../lib/ui/Start.svelte';
	import FrontPage from '../lib/ui/FrontPage.svelte';
	import Onboarding from '../lib/ui/Onboarding.svelte';
	import StatHelp from '../lib/ui/StatHelp.svelte';
	import { keepAwake } from '../lib/wakelock';
	import SettingsPanel from '../lib/ui/Settings.svelte';
	import { loadSettings, type Settings } from '../lib/settings';
	import Objectives from '../lib/ui/Objectives.svelte';
	import { objectives } from '../lib/game/objectives';
	import {
		audioPlayCount,
		configureAudio,
		renderBandPeak,
		renderBedBandPeak,
		renderBedPeak,
		renderPeak,
		renderTail,
		resetAudioPlayCount,
		sfx,
		startBed,
		stopBed,
		unlockAudio
	} from '../lib/audio/sound';
	import { hasOnboarded, markOnboarded } from '../lib/prefs';
	import { isDoubleTap } from '../lib/ui/tap';
	import Ticker from '../lib/ui/Ticker.svelte';
	import Ambience from '../lib/ui/Ambience.svelte';
	import { tickerLine } from '../lib/game/headlines';

	const TAP_SLOP_PX = 8;
	const FLY_ZOOM = 2.6;

	const game = new GameStore();

	let canvas: HTMLCanvasElement;
	let globe: Globe | null = null;
	let geometry: CountryGeometry[] = [];

	/** Opening view: 20°E, 15°N — Africa and Europe in the middle, the Americas at the left limb. */
	let view: View = { rotation: { lambda: -20, phi: -15 }, zoom: 1, width: 390, height: 844 };
	let gesture: GestureState = { pointers: [], view };

	let selected = $state<string | null>(null);
	let showEvolution = $state(false);
	let showNews = $state(false);
	let lastTap: { at: number; x: number; y: number } | null = null;
	let showTour = $state(false);
	let help = $state<'cpi' | 'credibility' | null>(null);
	let settings = $state<Settings>(loadSettings());
	let showSettings = $state(false);
	let showObjectives = $state(false);
	const missions = $derived(objectives(game.world));
	const claimable = $derived(
		missions.some((o) => o.done && !game.world.claimed.includes(o.id))
	);
	let seenEvents = 0;
	let wasScared = false;
	let pulse = $state<{ name: string; at: number } | null>(null);
	let pulseId = 0;
	let releaseWake: (() => void) | null = null;
	const latestEvent = $derived(game.world.events.at(-1) ?? null);
	let selectedRow = $derived(COUNTRIES.find((c: CountryRow) => c.name === selected) ?? null);

	let downPoint: { x: number; y: number } | null = null;
	let flightId = 0;
	let pumpId = 0;
	let drawId = 0;
	let momentumId = 0;
	let momentum: Velocity = { lambda: 0, phi: 0 };
	let lastMove: { x: number; y: number; t: number } | null = null;

	function draw(): void {
		const scare = Math.max(0, Math.min(1, (40 - game.world.credibility) / 40));
		globe?.draw(
			view,
			selected,
			(name) => heatFor(game.world.countries[name]?.perceivedInflation ?? 0),
			{ pulse, scare }
		);
	}

	/** Ring the country that was just acted on, then redraw until the ring fades. */
	function startPulse(name: string): void {
		pulse = { name, at: performance.now() };
		if (pulseId) cancelAnimationFrame(pulseId);
		const started = pulse.at;
		const tick = (now: number) => {
			draw();
			if (now - started < 720) pulseId = requestAnimationFrame(tick);
			else {
				pulseId = 0;
				pulse = null;
				draw();
			}
		};
		pulseId = requestAnimationFrame(tick);
	}

	/** One paint per frame, however many pointer moves arrive. */
	function scheduleDraw(): void {
		if (drawId) return;
		drawId = requestAnimationFrame(() => {
			drawId = 0;
			draw();
		});
	}

	function cancelFlight(): void {
		if (flightId) cancelAnimationFrame(flightId);
		flightId = 0;
	}

	function cancelMomentum(): void {
		if (momentumId) cancelAnimationFrame(momentumId);
		momentumId = 0;
		momentum = { lambda: 0, phi: 0 };
	}

	/**
	 * After the finger lifts, the globe keeps turning at the speed it was left
	 * at and slows down, the way a real sphere does. Disabled for reduced motion.
	 */
	function startMomentum(): void {
		cancelMomentum();
		if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
		if (Math.hypot(momentum.lambda, momentum.phi) < MOMENTUM_STOP) return;

		let velocity = momentum;
		let last = performance.now();
		const step = (now: number) => {
			const dt = Math.min(48, now - last);
			last = now;
			const result = stepMomentum(view, velocity, dt);
			view = result.view;
			velocity = result.velocity;
			draw();
			momentumId = result.done ? 0 : requestAnimationFrame(step);
		};
		momentumId = requestAnimationFrame(step);
	}

	/** A fling is recent motion averaged, not one jittery sample. */
	function trackMove(p: { x: number; y: number }, now: number): void {
		if (!lastMove) {
			lastMove = { ...p, t: now };
			return;
		}
		const dt = now - lastMove.t;
		if (dt < 4) {
			lastMove.x = p.x;
			lastMove.y = p.y;
			return;
		}
		const sample = flingVelocity(view, p.x - lastMove.x, p.y - lastMove.y, dt);
		momentum = {
			lambda: momentum.lambda * 0.5 + sample.lambda * 0.5,
			phi: momentum.phi * 0.5 + sample.phi * 0.5
		};
		lastMove = { ...p, t: now };
	}

	function fit(): void {
		if (!canvas) return;
		cancelMomentum();
		const rect = canvas.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 3);
		view = { ...view, width: rect.width, height: rect.height };
		gesture = { ...gesture, view };
		globe?.resize(rect.width, rect.height, dpr);
		cancelFlight();
		draw();
	}

	function flyToCountry(name: string): void {
		const country = geometry.find((g) => g.name === name);
		if (!country) return;

		cancelFlight();
		cancelMomentum();
		const from = { ...view, rotation: { ...view.rotation } };
		const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
		if (reduced) {
			view = { ...view, ...flyTo(from, { country, zoom: FLY_ZOOM }, 1) };
			draw();
			return;
		}

		const started = performance.now();
		const step = (now: number) => {
			const progress = Math.min(1, (now - started) / FLIGHT_MS);
			view = { ...view, ...flyTo(from, { country, zoom: FLY_ZOOM }, progress) };
			draw();
			flightId = progress < 1 ? requestAnimationFrame(step) : 0;
		};
		flightId = requestAnimationFrame(step);
	}

	function handleTap(tap: { x: number; y: number }): void {
		// A second tap in the same beat is a double tap: ignore it rather than
		// re-targeting the camera at whatever is under the finger mid-flight.
		const now = performance.now();
		if (isDoubleTap(lastTap, now, tap.x, tap.y)) return;
		lastTap = { at: now, x: tap.x, y: tap.y };

		const hit = pickCountry(view, tap, geometry);
		if (!hit) {
			selected = null;
			draw();
			return;
		}
		selected = hit;
		draw();
		flyToCountry(hit);
	}

	function point(event: PointerEvent): { x: number; y: number } {
		const rect = canvas.getBoundingClientRect();
		return { x: event.clientX - rect.left, y: event.clientY - rect.top };
	}

	function onPointerDown(event: PointerEvent): void {
		canvas.setPointerCapture?.(event.pointerId);
		cancelFlight();
		cancelMomentum();
		const p = { id: event.pointerId, ...point(event) };
		lastMove = { x: p.x, y: p.y, t: performance.now() };
		gesture = beginGesture({ pointers: gesture.pointers, view }, p);
		downPoint = gesture.pointers.length === 1 ? p : null;
	}

	function onPointerMove(event: PointerEvent): void {
		if (!gesture.pointers.some((p) => p.id === event.pointerId)) return;
		const before = gesture.pointers.length;
		const p = point(event);
		if (before === 1) trackMove(p, performance.now());
		gesture = moveGesture(gesture, { id: event.pointerId, ...p });
		// A pinch in progress is never a tap.
		if (before > 1) downPoint = null;
		view = gesture.view;
		scheduleDraw();
	}

	function onPointerUp(event: PointerEvent): void {
		const p = { id: event.pointerId, ...point(event) };
		const wasSingle = gesture.pointers.length === 1;
		const moved = downPoint ? Math.hypot(downPoint.x - p.x, downPoint.y - p.y) : Infinity;
		gesture = endGesture(gesture, p);
		downPoint = null;

		if (wasSingle && moved <= TAP_SLOP_PX) {
			handleTap(p);
			return;
		}
		if (wasSingle) startMomentum();
	}

	/** A cancelled pointer is an interruption, never a tap. */
	function onPointerCancel(event: PointerEvent): void {
		gesture = endGesture(gesture, { id: event.pointerId, ...point(event) });
		downPoint = null;
	}

	function applySettings(next: Settings): void {
		settings = next;
		configureAudio(next);
		document.documentElement.classList.toggle('no-motion', !next.motion);
		if (next.music && game.started && !game.world.outcome) startBed();
		if (!next.music) stopBed();
	}

	// Keep the screen on for the length of a run, and let it sleep again after.
	$effect(() => {
		const playing = game.started && !game.world.outcome;
		if (playing && !releaseWake) releaseWake = keepAwake();
		if (!playing && releaseWake) {
			releaseWake();
			releaseWake = null;
		}
	});

	onMount(() => {
		applySettings(settings);

		// Installed iOS apps can report a zero safe-area inset, which drops the HUD
		// under the status bar. Detect the mode and keep a floor.
		const standalone =
			(navigator as Navigator & { standalone?: boolean }).standalone === true ||
			window.matchMedia?.('(display-mode: standalone)').matches;
		document.documentElement.classList.toggle('pwa', Boolean(standalone));
	
		let observer: ResizeObserver | null = null;
		let resolution: MediaQueryList | null = null;

		const onResolutionChange = () => {
			fit();
			watchResolution();
		};
		const watchResolution = () => {
			if (typeof window.matchMedia !== 'function') return;
			resolution?.removeEventListener('change', onResolutionChange);
			resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
			resolution.addEventListener('change', onResolutionChange);
		};

		if (typeof ResizeObserver !== 'undefined') {
			observer = new ResizeObserver(fit);
			observer.observe(canvas);
		}
		window.addEventListener('resize', fit);
		window.addEventListener('orientationchange', fit);
		watchResolution();

		installTestHook({
			ready: () => geometry.length > 0,
			day: () => game.world.day,
			select: (name) => {
				selected = name;
				draw();
			},
			selected: () => selected,
			zoomTo: (zoom) => {
				cancelFlight();
				view = clampView({ ...view, zoom });
				draw();
			},
			push: (name, amount) => game.push(name, amount),
			capture: (name, level) => game.capture(name, level),
			evolve: (id) => game.evolve(id),
			ability: (name, country) => game.ability(name, country),
			outcome: () => game.world.outcome,
			insight: () => game.world.insight,
			start: (origin, country) => game.begin(origin, country),
			headline: () => tickerLine(game.world),
			forceEnding: (outcome) => {
				game.world = { ...game.world, outcome };
			},
			setSpeed: (speed) => game.setSpeed(speed),
			advanceSeconds: (seconds) => {
				game.advanceBy(seconds * 1000);
				draw();
			},
			centerOn: (name) => {
				const country = geometry.find((g) => g.name === name);
				if (!country) return;
				cancelFlight();
				view = { ...view, ...flyTo({ ...view }, { country, zoom: FLY_ZOOM }, 1) };
				draw();
			},
			audioPeak: (voice) => renderPeak(voice),
			audioBandPeak: (voice) => renderBandPeak(voice),
			audioTail: (voice) => renderTail(voice),
			audioBedPeak: () => renderBedPeak(),
			audioBedBandPeak: () => renderBedBandPeak(),
			audioPlays: () => audioPlayCount(),
			audioResetPlays: () => resetAudioPlayCount(),
			projectCountry: (name) => {
				const country = geometry.find((g) => g.name === name);
				return country ? countryCentroid(view, country) : { x: 0, y: 0, visible: false };
			}
		});

		void game.load().then(() => {
			// Playwright drives the game directly; a real player sees the start screen.
			const autoStart = location.search.includes('test=1') && !location.search.includes('test=start');
			if (autoStart) game.begin('stimulus', 'Argentina');
		});

		// The simulation's heartbeat: one call per frame, and the store decides
		// how many days that is worth at the current speed.
		let lastFrame = performance.now();
		const pump = (now: number) => {
			const elapsed = Math.min(250, now - lastFrame);
			lastFrame = now;
			const before = game.world.day;
			game.advanceBy(elapsed);
			if (game.world.day !== before) {
				draw();
				if (game.world.events.length > seenEvents) {
					seenEvents = game.world.events.length;
					sfx('phase');
				}
				const scared = game.world.credibility < 40;
				if (scared && !wasScared) sfx('alarm');
				wasScared = scared;
			}
			if (game.world.outcome) stopBed();
			pumpId = requestAnimationFrame(pump);
		};
		pumpId = requestAnimationFrame(pump);

		void loadGeometry()
			.then((loaded: CountryGeometry[]) => {
				// The component can unmount while geometry is still parsing.
				if (!canvas) return;
				geometry = loaded;
				globe = createGlobe({ canvas, geometry });
				fit();
			})
			.catch((error: unknown) => {
				console.error('could not load world geometry', error);
			});

		return () => {
			observer?.disconnect();
			resolution?.removeEventListener('change', onResolutionChange);
			window.removeEventListener('resize', fit);
			window.removeEventListener('orientationchange', fit);
			cancelFlight();
			cancelMomentum();
			if (drawId) cancelAnimationFrame(drawId);
			if (pumpId) cancelAnimationFrame(pumpId);
			game.stop();
			globe?.destroy();
		};
	});
</script>

<div class="topstack">
		<Hud
			world={game.world}
			income={game.incomePerDay}
			speed={game.speed}
			onset={(speed) => {
				sfx('ui');
				game.setSpeed(speed);
			}}
			onhelp={(stat) => (help = stat)}
		/>
		<div class="controls">
			<div class="col">
				<button class="chip" data-testid="open-news" onclick={() => (showNews = true)}>NEWS</button>
				<button
					class="chip"
					data-testid="open-objectives"
					onclick={() => {
						sfx('ui');
						showObjectives = true;
					}}
				>
					MISSIONS{#if claimable}<span class="pip" aria-label="reward ready"></span>{/if}
				</button>
			</div>
			<div class="col right">
				<button
					class="chip accent"
					data-testid="open-evolution"
					onclick={() => (showEvolution = true)}
				>
					EVOLVE
				</button>
				<button
					class="chip icon"
					data-testid="open-settings"
					aria-label="Settings"
					onclick={() => (showSettings = true)}
				>
					⚙
				</button>
			</div>
		</div>
	</div>

<main aria-label="World">
	<canvas
		bind:this={canvas}
		data-testid="globe-canvas"
		aria-label="World map"
		onpointerdown={onPointerDown}
		onpointermove={onPointerMove}
		onpointerup={onPointerUp}
		onpointercancel={onPointerCancel}
	></canvas>

	{#if game.started && !game.world.outcome}
		<Ambience fear={Math.max(0, Math.min(1, (40 - game.world.credibility) / 40))} />
	{/if}

	{#if game.started && !game.world.outcome && !showTour}
	<Ticker line={tickerLine(game.world)} />
{/if}
</main>

{#if !game.started}
	<Start
		canResume={game.hasSave}
		onstart={(origin, country) => {
			unlockAudio();
			game.begin(origin, country);
			showTour = !hasOnboarded();
			if (settings.music) startBed();
		}}
		onresume={() => {
			unlockAudio();
			game.resume();
			if (settings.music) startBed();
		}}
	/>
{/if}

{#if game.world.pactDays !== null}
	<div class="pact" data-testid="pact">The Pact signs in {game.world.pactDays} days</div>
{/if}

{#if showObjectives}
	<Objectives
		list={missions}
		claimed={game.world.claimed}
		onclaim={(id) => {
			if (game.claimObjective(id)) sfx('confirm');
		}}
		onclose={() => (showObjectives = false)}
	/>
{/if}

{#if showSettings}
	<SettingsPanel
		settings={settings}
		onchange={applySettings}
		onclose={() => (showSettings = false)}
		onrestart={() => {
			stopBed();
			game.restart();
			selected = null;
			showSettings = false;
			draw();
		}}
	/>
{/if}

{#if help}
	<StatHelp stat={help} world={game.world} onclose={() => (help = null)} />
{/if}

{#if showTour}
	<Onboarding
		ondone={() => {
			markOnboarded();
			showTour = false;
		}}
	/>
{/if}

{#if showNews}
	<FrontPage world={game.world} onclose={() => (showNews = false)} />
{/if}

{#if showEvolution}
	<Evolution
		state={game.world}
		onbuy={(id) => game.evolve(id)}
		onclose={() => (showEvolution = false)}
	/>
{/if}

{#if game.world.outcome}
	<Ending
		outcome={game.world.outcome}
		world={game.world}
		onrestart={() => {
			game.restart();
			selected = null;
			showEvolution = false;
			draw();
		}}
	/>
{/if}

{#if selectedRow && game.world.countries[selectedRow.name]}
	<Dossier
		row={selectedRow}
		country={game.world.countries[selectedRow.name]}
		onpush={(amount) => {
			if (!selected) return false;
			const ok = game.push(selected, amount);
			if (ok) startPulse(selected);
			return ok;
		}}
		oncapture={(level) => {
			if (!selected) return false;
			const ok = game.capture(selected, level);
			if (ok) startPulse(selected);
			return ok;
		}}
		onability={(name) => (selected ? game.ability(name, selected) : false)}
		money={game.availableMoney}
		income={game.incomePerDay}
		credibility={game.world.credibility}
		lost={Boolean(selected && game.world.lost[selected])}
		onclose={() => {
			selected = null;
			draw();
		}}
		onevolve={() => (showEvolution = true)}
	/>
{/if}

<style>

	.topstack {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		z-index: 10;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		pointer-events: none;
	}

	.topstack > * {
		pointer-events: auto;
	}

	.controls {
		display: flex;
		justify-content: space-between;
		padding: 0 0.75rem;
		pointer-events: none;
	}

	.col {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		align-items: flex-start;
		pointer-events: auto;
	}

	.col.right {
		align-items: flex-end;
	}

	.chip {
		min-height: 44px;
		padding: 0 0.9rem;
		border: 1px solid #2d3742;
		border-radius: 8px;
		background: rgba(17, 22, 29, 0.85);
		color: var(--ink-dim);
		font-family: 'IBM Plex Mono', monospace;
		font-size: 0.65rem;
		letter-spacing: 0.12em;
	}

	.chip.accent {
		border-color: var(--ember);
		background: rgba(201, 102, 58, 0.16);
		color: var(--ember-soft);
	}

	.chip.icon {
		min-width: 44px;
		padding: 0;
		font-size: 0.9rem;
	}

	.pact {
		position: fixed;
		left: 50%;
		transform: translateX(-50%);
		top: calc(3.5rem + env(safe-area-inset-top));
		z-index: 10;
		padding: 0.25rem 0.6rem;
		border: 1px solid #7a3320;
		border-radius: 999px;
		background: rgba(201, 102, 58, 0.18);
		color: var(--ember-soft);
		font-family: 'IBM Plex Mono', monospace;
		font-size: 0.6rem;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		white-space: nowrap;
	}


	.pip {
		display: inline-block;
		width: 6px;
		height: 6px;
		margin-left: 5px;
		border-radius: 50%;
		background: var(--ember-soft);
		vertical-align: middle;
	}



	canvas {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		touch-action: none;
	}
</style>
