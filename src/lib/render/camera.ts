import { geoCentroid } from 'd3-geo';
import type { CountryGeometry } from './geometry';
import { clampView, type Rotation, type View } from './projection';

export const FLIGHT_MS = 450;

/** The rotation that puts the country's centroid at the centre of the globe. */
export function targetRotationFor(geometry: CountryGeometry): Rotation {
	const [lon, lat] = geoCentroid({
		type: 'MultiPolygon',
		coordinates: geometry.polygons
	} as never) as [number, number];
	return { lambda: -lon, phi: -lat };
}

/** Signed shortest delta between two longitudes, in (-180, 180]. */
function shortestDelta(from: number, to: number): number {
	return ((((to - from) % 360) + 540) % 360) - 180;
}

function easeOutCubic(t: number): number {
	return 1 - Math.pow(1 - t, 3);
}

/**
 * Interpolates the camera from `from` to the country at `progress` (0..1).
 *
 * Returns only rotation and zoom: the caller keeps its own live width/height, so
 * a resize or rotation during a flight is never reverted on the next frame.
 */
export function flyTo(
	from: View,
	target: { country: CountryGeometry; zoom: number },
	progress: number
): { rotation: Rotation; zoom: number } {
	const t = easeOutCubic(Math.min(1, Math.max(0, progress)));
	const to = targetRotationFor(target.country);
	const next = clampView({
		...from,
		rotation: {
			lambda: from.rotation.lambda + shortestDelta(from.rotation.lambda, to.lambda) * t,
			phi: from.rotation.phi + (to.phi - from.rotation.phi) * t
		},
		zoom: from.zoom + (target.zoom - from.zoom) * t
	});
	return { rotation: next.rotation, zoom: next.zoom };
}
