import { geoCentroid } from 'd3-geo';
import type { CountryGeometry } from './geometry';
import { clampView, type Rotation, type View } from './projection';

export const FLIGHT_MS = 450;

/** The rotation that puts the country's centroid at the centre of the globe. */
export function targetRotationFor(geometry: CountryGeometry): Rotation {
	const shape = {
		type: 'MultiPolygon',
		coordinates: geometry.rings.map((ring) => [ring]),
	} as never;
	const [lon, lat] = geoCentroid(shape) as [number, number];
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
 * Longitude takes the short way round, so the globe never spins the long way
 * to reach a neighbour.
 */
export function flyTo(
	from: View,
	target: { country: CountryGeometry; zoom: number },
	progress: number,
): View {
	const t = easeOutCubic(Math.min(1, Math.max(0, progress)));
	const to = targetRotationFor(target.country);

	return clampView({
		...from,
		rotation: {
			lambda: from.rotation.lambda + shortestDelta(from.rotation.lambda, to.lambda) * t,
			phi: from.rotation.phi + (to.phi - from.rotation.phi) * t,
		},
		zoom: from.zoom + (target.zoom - from.zoom) * t,
	});
}
