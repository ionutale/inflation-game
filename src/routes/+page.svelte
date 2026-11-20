<script lang="ts">
	import { onMount } from 'svelte';
	import type { CountryGeometry } from '../lib/render/geometry';
	import { loadGeometry } from '../lib/render/geometry';
	import { createGlobe, type Globe } from '../lib/render/globe';
	import type { View } from '../lib/render/projection';

	let canvas: HTMLCanvasElement;
	let globe: Globe | null = null;

	/** Start over the Atlantic: the Americas and Europe both in view. */
	const view: View = { rotation: { lambda: -20, phi: -15 }, zoom: 1, width: 390, height: 844 };

	function fit(): void {
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		if (rect.width === 0 || rect.height === 0) return;
		const dpr = Math.min(window.devicePixelRatio || 1, 3);
		view.width = rect.width;
		view.height = rect.height;
		globe?.resize(rect.width, rect.height, dpr);
		globe?.draw(view, null);
	}

	onMount(() => {
		let observer: ResizeObserver | null = null;
		if (typeof ResizeObserver !== 'undefined') {
			observer = new ResizeObserver(fit);
			observer.observe(canvas);
		}

		void loadGeometry().then((geometry: CountryGeometry[]) => {
			// The component can unmount while geometry is still parsing.
			if (!canvas) return;
			globe = createGlobe({ canvas, geometry });
			fit();
		});

		return () => observer?.disconnect();
	});
</script>

<canvas bind:this={canvas} data-testid="globe-canvas" aria-label="World map"></canvas>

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
