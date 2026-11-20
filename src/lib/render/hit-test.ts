import type { CountryGeometry } from './geometry';
import { countryCentroid, countryPath, type View } from './projection';

/** Half of the effective tap target: 24px radius gives a 48px target. */
export const SNAP_RADIUS_PX = 24;

export type PixelSampler = (x: number, y: number) => { r: number; g: number; b: number } | null;

/**
 * Encodes a country's index as an opaque colour. Index 0 is `rgb(0,0,1)`, so a
 * black pixel always means "nothing was drawn here".
 */
export function idColor(index: number): string {
	const n = index + 1;
	return `rgb(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255})`;
}

export function colorId(r: number, g: number, b: number): number | null {
	const n = (r << 16) | (g << 8) | b;
	return n === 0 ? null : n - 1;
}

const VOTE_OFFSETS: [number, number][] = [
	[0, 0],
	[2, 0],
	[-2, 0],
	[0, 2],
	[0, -2]
];

/**
 * The majority id of five samples around a point. Border pixels are blended
 * colours that decode to a third, unrelated country, so a single sample is not
 * trustworthy; the neighbours of a border pixel are real ids and outvote it.
 * Returns null when nothing has a majority, which falls through to snapping.
 */
export function majorityId(sample: PixelSampler, x: number, y: number): number | null {
	const votes = new Map<number, number>();
	for (const [dx, dy] of VOTE_OFFSETS) {
		const pixel = sample(x + dx, y + dy);
		if (!pixel) continue;
		const id = colorId(pixel.r, pixel.g, pixel.b);
		if (id === null) continue;
		votes.set(id, (votes.get(id) ?? 0) + 1);
	}

	let best: number | null = null;
	let bestVotes = 0;
	for (const [id, count] of votes) {
		if (count > bestVotes) {
			bestVotes = count;
			best = id;
		}
	}
	return bestVotes >= 3 ? best : null;
}

/**
 * Nearest country whose centroid is on the near side of the globe, within
 * `SNAP_RADIUS_PX`. A country that has rotated to the back is never a candidate,
 * even if its projected position happens to be near the tap.
 */
export function snapToNearestVisible(
	view: View,
	tap: { x: number; y: number },
	geometry: CountryGeometry[]
): string | null {
	let best: string | null = null;
	let bestDistance = SNAP_RADIUS_PX;

	for (const country of geometry) {
		const centroid = countryCentroid(view, country);
		if (!centroid.visible) continue;
		const distance = Math.hypot(centroid.x - tap.x, centroid.y - tap.y);
		if (distance <= bestDistance) {
			bestDistance = distance;
			best = country.name;
		}
	}

	return best;
}

function createBufferSampler(view: View, geometry: CountryGeometry[]): PixelSampler {
	const width = Math.max(1, Math.round(view.width));
	const height = Math.max(1, Math.round(view.height));
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d', { willReadFrequently: true });
	if (!ctx) return () => null;

	ctx.clearRect(0, 0, width, height);
	geometry.forEach((country, index) => {
		ctx.fillStyle = idColor(index);
		ctx.fill(countryPath(view, country));
	});

	return (x: number, y: number) => {
		if (x < 0 || y < 0 || x >= width || y >= height) return null;
		const data = ctx.getImageData(Math.round(x), Math.round(y), 1, 1).data;
		if (data[3] === 0) return null;
		return { r: data[0], g: data[1], b: data[2] };
	};
}

interface CachedBuffer {
	key: string;
	sample: PixelSampler;
}

/** One buffer per view; a drag or a flight invalidates it. */
let cachedBuffer: CachedBuffer | null = null;

function bufferKey(view: View, geometry: CountryGeometry[]): string {
	return [
		view.rotation.lambda.toFixed(3),
		view.rotation.phi.toFixed(3),
		view.zoom.toFixed(3),
		Math.round(view.width),
		Math.round(view.height),
		geometry.length
	].join('|');
}

function bufferSampler(view: View, geometry: CountryGeometry[]): PixelSampler {
	const key = bufferKey(view, geometry);
	if (cachedBuffer && cachedBuffer.key === key) return cachedBuffer.sample;
	const sample = createBufferSampler(view, geometry);
	cachedBuffer = { key, sample };
	return sample;
}

/**
 * Exact selection from the cached offscreen ID buffer, then a nearest-centroid
 * snap for fingers that landed beside a country. `sampler` exists so the logic
 * is testable without a canvas implementation.
 */
export function pickCountry(
	view: View,
	tap: { x: number; y: number },
	geometry: CountryGeometry[],
	sampler?: PixelSampler
): string | null {
	const sample = sampler ?? bufferSampler(view, geometry);
	const id = majorityId(sample, tap.x, tap.y);
	if (id !== null && geometry[id]) return geometry[id].name;
	return snapToNearestVisible(view, tap, geometry);
}
