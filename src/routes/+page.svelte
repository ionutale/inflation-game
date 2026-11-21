<script lang="ts">
	import { onMount } from 'svelte';
	import { COUNTRIES, type CountryRow } from '../lib/game/content/countries';
	import { FLIGHT_MS, flyTo } from '../lib/render/camera';
	import {
		beginGesture,
		endGesture,
		moveGesture,
		type GestureState
	} from '../lib/render/gestures';
	import { loadGeometry, type CountryGeometry } from '../lib/render/geometry';
	import { createGlobe, type Globe } from '../lib/render/globe';
	import { pickCountry } from '../lib/render/hit-test';
	import { clampView, countryCentroid, type View } from '../lib/render/projection';
	import { installTestHook } from '../lib/test-hook';
	import CountryStub from '../lib/ui/CountryStub.svelte';

	const TAP_SLOP_PX = 8;
	const FLY_ZOOM = 2.6;

	let canvas: HTMLCanvasElement;
	let globe: Globe | null = null;
	let geometry: CountryGeometry[] = [];

	/** Opening view: 20°E, 15°N — Africa and Europe in the middle, the Americas at the left limb. */
	let view: View = { rotation: { lambda: -20, phi: -15 }, zoom: 1, width: 390, height: 844 };
	let gesture: GestureState = { pointers: [], view };

	let selected = $state<string | null>(null);
	let selectedRow = $derived(COUNTRIES.find((c: CountryRow) => c.name === selected) ?? null);

	let downPoint: { x: number; y: number } | null = null;
	let flightId = 0;
	let drawId = 0;

	function draw(): void {
		globe?.draw(view, selected);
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

	function fit(): void {
		if (!canvas) return;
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
		const p = { id: event.pointerId, ...point(event) };
		gesture = beginGesture({ pointers: gesture.pointers, view }, p);
		downPoint = gesture.pointers.length === 1 ? p : null;
	}

	function onPointerMove(event: PointerEvent): void {
		if (!gesture.pointers.some((p) => p.id === event.pointerId)) return;
		const before = gesture.pointers.length;
		gesture = moveGesture(gesture, { id: event.pointerId, ...point(event) });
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

		if (wasSingle && moved <= TAP_SLOP_PX) handleTap(p);
	}

	/** A cancelled pointer is an interruption, never a tap. */
	function onPointerCancel(event: PointerEvent): void {
		gesture = endGesture(gesture, { id: event.pointerId, ...point(event) });
		downPoint = null;
	}

	onMount(() => {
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
			select: (name) => {
				selected = name;
				draw();
			},
			selected: () => selected,
			zoomTo: (zoom) => {
				view = clampView({ ...view, zoom });
				draw();
			},
			centerOn: (name) => {
				const country = geometry.find((g) => g.name === name);
				if (!country) return;
				cancelFlight();
				view = { ...view, ...flyTo({ ...view }, { country, zoom: FLY_ZOOM }, 1) };
				draw();
			},
			projectCountry: (name) => {
				const country = geometry.find((g) => g.name === name);
				return country ? countryCentroid(view, country) : { x: 0, y: 0, visible: false };
			}
		});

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
			if (drawId) cancelAnimationFrame(drawId);
			globe?.destroy();
		};
	});
</script>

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
</main>

{#if selectedRow}
	<CountryStub
		name={selectedRow.name}
		region={selectedRow.region}
		tier={selectedRow.tier}
		onclose={() => {
			selected = null;
			draw();
		}}
	/>
{/if}

<style>
	canvas {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		display: block;
		touch-action: none;
	}
</style>
