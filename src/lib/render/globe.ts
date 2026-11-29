import { geoGraticule10, geoPath } from 'd3-geo';
import type { CountryGeometry } from './geometry';
import { heatColor, heatEdge, type Heat } from './heat';
import { countryCentroid, countryFeature, createProjection, globeRadius, type View } from './projection';

export interface GlobeOptions {
	canvas: HTMLCanvasElement;
	geometry: CountryGeometry[];
}

export interface GlobeEffect {
	/** A country to ring, and when the ring started (ms). */
	pulse?: { name: string; at: number } | null;
	/** 0..1 — how frightened the world is. Tints the edges. */
	scare?: number;
}

export interface Globe {
	/** Sizes the backing store. The CSS box belongs to CSS, never to this call. */
	resize(width: number, height: number, dpr: number): void;
	draw(
		view: View,
		selection: string | null,
		heat: (name: string) => Heat,
		effect?: GlobeEffect
	): void;
	destroy(): void;
}

const SELECTION_RING = 2;
const SELECTION_FILL = '#e0793f';
const SELECTION_EDGE = '#f6c9a8';
const CALM_EDGE = 0.5;

export function createGlobe({ canvas, geometry }: GlobeOptions): Globe {
	const context = canvas.getContext('2d');
	let width = 0;
	let height = 0;
	let dpr = 1;

	function resize(nextWidth: number, nextHeight: number, nextDpr: number): void {
		width = nextWidth;
		height = nextHeight;
		dpr = nextDpr;
		canvas.width = Math.round(nextWidth * nextDpr);
		canvas.height = Math.round(nextHeight * nextDpr);
		context?.setTransform(nextDpr, 0, 0, nextDpr, 0, 0);
	}

	function drawSphere(ctx: CanvasRenderingContext2D, view: View): void {
		const cx = view.width / 2;
		const cy = view.height / 2;
		const radius = globeRadius(view);
		const fill = ctx.createRadialGradient(
			cx - radius * 0.3,
			cy - radius * 0.35,
			radius * 0.1,
			cx,
			cy,
			radius
		);
		fill.addColorStop(0, '#1e2b37');
		fill.addColorStop(0.7, '#101820');
		fill.addColorStop(1, '#0a0f14');
		ctx.beginPath();
		ctx.arc(cx, cy, radius, 0, Math.PI * 2);
		ctx.fillStyle = fill;
		ctx.fill();
	}

	function draw(
		view: View,
		selection: string | null,
		heat: (name: string) => Heat,
		effect: GlobeEffect = {}
	): void {
		if (!context || width === 0) return;
		const ctx = context;

		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, width, height);
		drawSphere(ctx, view);

		const cx = view.width / 2;
		const cy = view.height / 2;
		const radius = globeRadius(view);

		// One projection and one path generator per frame, streaming straight
		// into the context instead of building SVG strings per country.
		const toPath = geoPath(createProjection(view), ctx);

		ctx.save();
		ctx.beginPath();
		ctx.arc(cx, cy, radius, 0, Math.PI * 2);
		ctx.clip();

		const graticule = toPath(geoGraticule10() as never);
		if (graticule) {
			ctx.strokeStyle = 'rgba(139, 152, 168, 0.12)';
			ctx.lineWidth = 0.5;
			ctx.stroke();
		}

		for (const country of geometry) {
			const level = heat(country.name);
			const chosen = country.name === selection;

			ctx.beginPath();
			toPath(countryFeature(country) as never);
			ctx.fillStyle = chosen ? SELECTION_FILL : heatColor(level);
			ctx.fill();
			ctx.strokeStyle = chosen ? SELECTION_EDGE : heatEdge(level);
			ctx.lineWidth = chosen ? SELECTION_RING : CALM_EDGE;
			ctx.stroke();
		}
		ctx.restore();

		// A ring where the player just acted, so the map answers the press.
		if (effect.pulse) {
			const country = geometry.find((g) => g.name === effect.pulse!.name);
			if (country) {
				const centre = countryCentroid(view, country);
				const age = Math.min(1, (performance.now() - effect.pulse.at) / 700);
				if (centre.visible && age < 1) {
					ctx.beginPath();
					ctx.arc(centre.x, centre.y, 8 + age * 70, 0, Math.PI * 2);
					ctx.strokeStyle = `rgba(246, 201, 168, ${0.7 * (1 - age)})`;
					ctx.lineWidth = 2.5 * (1 - age) + 0.5;
					ctx.stroke();
				}
			}
		}

		// And the world's fear as a vignette: the edges close in.
		const scare = effect.scare ?? 0;
		if (scare > 0.01) {
			const radius = Math.max(width, height);
			const vignette = ctx.createRadialGradient(
				width / 2,
				height / 2,
				radius * 0.35,
				width / 2,
				height / 2,
				radius * 0.75
			);
			vignette.addColorStop(0, 'rgba(201, 102, 58, 0)');
			vignette.addColorStop(1, `rgba(201, 102, 58, ${0.28 * scare})`);
			ctx.fillStyle = vignette;
			ctx.fillRect(0, 0, width, height);
		}
	}

	function destroy(): void {
		// No listeners or buffers are owned here; the hit-test buffer is cached
		// in its own module and keyed by the view.
	}

	return { resize, draw, destroy };
}
