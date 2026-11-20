import { geoGraticule10, geoPath } from 'd3-geo';
import type { CountryGeometry } from './geometry';
import { heatColor, heatEdge, type Heat } from './heat';
import { countryPath, createProjection, globeRadius, type View } from './projection';

export interface GlobeOptions {
	canvas: HTMLCanvasElement;
	geometry: CountryGeometry[];
}

export interface Globe {
	resize(width: number, height: number, dpr: number): void;
	draw(view: View, selection: string | null): void;
	destroy(): void;
}

const SELECTION_RING = 2;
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
		canvas.style.width = `${nextWidth}px`;
		canvas.style.height = `${nextHeight}px`;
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
			radius,
		);
		fill.addColorStop(0, '#1e2b37');
		fill.addColorStop(0.7, '#101820');
		fill.addColorStop(1, '#0a0f14');
		ctx.beginPath();
		ctx.arc(cx, cy, radius, 0, Math.PI * 2);
		ctx.fillStyle = fill;
		ctx.fill();
	}

	function drawGraticule(ctx: CanvasRenderingContext2D, view: View): void {
		const d = geoPath(createProjection(view))(geoGraticule10() as never);
		if (!d) return;
		ctx.strokeStyle = 'rgba(139, 152, 168, 0.12)';
		ctx.lineWidth = 0.5;
		ctx.stroke(new Path2D(d));
	}

	function draw(view: View, selection: string | null): void {
		if (!context || width === 0) return;
		const ctx = context;

		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, width, height);
		drawSphere(ctx, view);

		const cx = view.width / 2;
		const cy = view.height / 2;
		const radius = globeRadius(view);
		ctx.save();
		ctx.beginPath();
		ctx.arc(cx, cy, radius, 0, Math.PI * 2);
		ctx.clip();
		drawGraticule(ctx, view);

		for (const country of geometry) {
			// No simulation yet: every country starts calm. Heat arrives in plan 2.
			const heat: Heat = 0;
			const path = countryPath(view, country);
			ctx.fillStyle = country.name === selection ? heatColor(3) : heatColor(heat);
			ctx.fill(path);
			ctx.strokeStyle = country.name === selection ? '#f6c9a8' : heatEdge(heat);
			ctx.lineWidth = country.name === selection ? SELECTION_RING : CALM_EDGE;
			ctx.stroke(path);
		}
		ctx.restore();
	}

	function destroy(): void {
		// Nothing to release yet: the renderer owns no listeners or offscreen
		// buffers. Kept so callers can treat every renderer the same way.
	}

	return { resize, draw, destroy };
}
