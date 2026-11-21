import {
	geoArea,
	geoCentroid,
	geoDistance,
	geoOrthographic,
	geoPath,
	type GeoProjection
} from 'd3-geo';
import type { CountryGeometry } from './geometry';

export interface Rotation {
	/** Degrees of spin about the polar axis. The point at longitude `-lambda` is centred. */
	lambda: number;
	/** Degrees of tilt. The point at latitude `-phi` is centred. */
	phi: number;
}

export interface View {
	rotation: Rotation;
	zoom: number;
	width: number;
	height: number;
}

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 8;
export const MAX_PHI = 85;

/** The globe's diameter is 0.74 of the short screen edge at zoom 1. */
const RADIUS_FACTOR = 0.37;

export function globeRadius(view: View): number {
	return Math.min(view.width, view.height) * RADIUS_FACTOR * view.zoom;
}

export function createProjection(view: View): GeoProjection {
	return geoOrthographic()
		.rotate([view.rotation.lambda, view.rotation.phi])
		.translate([view.width / 2, view.height / 2])
		.scale(globeRadius(view));
}

/** The country as a spherical MultiPolygon, holes included. */
export function countryFeature(geometry: CountryGeometry): GeoJSON.MultiPolygon {
	return { type: 'MultiPolygon', coordinates: geometry.polygons };
}

function clamp(value: number, min: number, max: number): number {
	if (!Number.isFinite(value)) return min;
	return Math.min(max, Math.max(min, value));
}

/** Wrap into (-180, 180] without ever returning `-0`. */
function wrapLambda(lambda: number): number {
	if (!Number.isFinite(lambda)) return 0;
	const wrapped = (((lambda + 180) % 360) + 360) % 360 - 180;
	return wrapped === 0 ? 0 : wrapped;
}

export function clampView(view: View): View {
	return {
		...view,
		rotation: {
			lambda: wrapLambda(view.rotation.lambda),
			phi: clamp(view.rotation.phi, -MAX_PHI, MAX_PHI)
		},
		zoom: clamp(view.zoom, MIN_ZOOM, MAX_ZOOM)
	};
}

function isVisible(view: View, lonLat: [number, number]): boolean {
	const center: [number, number] = [-view.rotation.lambda, -view.rotation.phi];
	return geoDistance(lonLat, center) < Math.PI / 2;
}

export function projectPoint(
	view: View,
	lonLat: [number, number]
): { x: number; y: number; visible: boolean } {
	const projected = createProjection(view)(lonLat);
	const visible = isVisible(view, lonLat);
	if (!projected) return { x: Number.NaN, y: Number.NaN, visible: false };
	return { x: projected[0], y: projected[1], visible };
}

/**
 * The country's screen path at device-pixel ratio 1. Callers scale their
 * context; the path never carries DPR.
 */
export function countryPath(view: View, geometry: CountryGeometry): Path2D {
	const d = geoPath(createProjection(view))(countryFeature(geometry) as never);
	const path = new Path2D();
	if (d) path.addPath(new Path2D(d));
	return path;
}

/**
 * The centroid of a country's largest polygon, in [lon, lat].
 *
 * Whole-feature centroids are wrong for countries with overseas territory:
 * France's includes French Guiana, which puts its centre in the Atlantic and
 * makes its nearest neighbours Brazil and Suriname.
 */
export function countryCenter(geometry: CountryGeometry): [number, number] {
	let best = geometry.polygons[0];
	let bestArea = -1;
	for (const polygon of geometry.polygons) {
		const area = geoArea({ type: 'Polygon', coordinates: polygon } as never);
		if (area > bestArea) {
			bestArea = area;
			best = polygon;
		}
	}
	return geoCentroid({ type: 'Polygon', coordinates: best } as never) as [number, number];
}

/**
 * Screen position of the country's centre. `visible` says whether that position
 * is on the near side — hit snapping must ignore the far side, while camera
 * targeting may still use the position.
 */
export function countryCentroid(
	view: View,
	geometry: CountryGeometry
): { x: number; y: number; visible: boolean } {
	const centroid = countryCenter(geometry);
	const projected = createProjection(view)(centroid);
	return {
		x: projected?.[0] ?? Number.NaN,
		y: projected?.[1] ?? Number.NaN,
		visible: isVisible(view, centroid)
	};
}
