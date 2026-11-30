import type { CountryGeometry } from '../render/geometry';
import { countryCenter } from '../render/projection';
import type { CountryId } from './types';

export type TradeLinks = Record<CountryId, Array<{ to: CountryId; weight: number }>>;

/** Financial links that distance alone gets wrong. */
const OVERRIDES: Array<[CountryId, CountryId, number]> = [
	['United States of America', 'China', 0.9],
	['United States of America', 'Japan', 0.6],
	['United Kingdom', 'United States of America', 0.6],
	['China', 'Germany', 0.5],
	['United States of America', 'Germany', 0.5]
];

const NEIGHBOURS = 6;
const DISTANCE_KM = 2200;

function haversineKm(a: [number, number], b: [number, number]): number {
	const toRad = Math.PI / 180;
	const [lon1, lat1] = [a[0] * toRad, a[1] * toRad];
	const [lon2, lat2] = [b[0] * toRad, b[1] * toRad];
	const dLat = lat2 - lat1;
	const dLon = lon2 - lon1;
	const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
	return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Trade links from great-circle distance between centroids, then symmetrised
 * and normalised. A hand-built border table would be more accurate at the
 * margins and much more work; at portrait size nobody can tell, and every
 * island still gets neighbours.
 */
function rawEdges(geometry: CountryGeometry[]): Map<CountryId, Map<CountryId, number>> {
	const points = new Map<CountryId, [number, number]>();
	for (const country of geometry) points.set(country.name, countryCenter(country));

	const ids = [...points.keys()];
	const edges = new Map<CountryId, Map<CountryId, number>>();
	for (const id of ids) edges.set(id, new Map());

	// Nearest neighbours, both directions, keeping the stronger weight.
	for (const a of ids) {
		const scored = ids
			.filter((b) => b !== a)
			.map((b) => ({ b, w: Math.exp(-haversineKm(points.get(a)!, points.get(b)!) / DISTANCE_KM) }))
			.sort((x, y) => y.w - x.w)
			.slice(0, NEIGHBOURS);

		for (const { b, w } of scored) {
			const ab = edges.get(a)!;
			const ba = edges.get(b)!;
			const shared = Math.max(w, ba.get(a) ?? 0);
			ab.set(b, Math.max(ab.get(b) ?? 0, shared));
			ba.set(a, Math.max(ba.get(a) ?? 0, shared));
		}
	}

	for (const [a, b, weight] of OVERRIDES) {
		const ab = edges.get(a);
		const ba = edges.get(b);
		if (!ab || !ba) continue;
		ab.set(b, Math.max(ab.get(b) ?? 0, weight));
		ba.set(a, Math.max(ba.get(a) ?? 0, weight));
	}

	return edges;
}

/**
 * How exposed each economy is to imports, from the same raw weights the links
 * use — before normalisation makes every country sum to one. Max-normalised
 * across the world, so a hub is 1 and a closed economy is small.
 */
export function buildOpenness(geometry: CountryGeometry[]): Record<CountryId, number> {
	const edges = rawEdges(geometry);
	const sums: Record<CountryId, number> = {};
	let maximum = 0;
	for (const [id, neighbours] of edges) {
		const total = [...neighbours.values()].reduce((sum, weight) => sum + weight, 0);
		sums[id] = total;
		maximum = Math.max(maximum, total);
	}
	for (const id of Object.keys(sums)) sums[id] = maximum > 0 ? sums[id] / maximum : 0;
	return sums;
}

export function buildTradeLinks(geometry: CountryGeometry[]): TradeLinks {
	const edges = rawEdges(geometry);
	const links: TradeLinks = {};
	for (const [from, to] of edges) {
		const entries = [...to.entries()];
		const total = entries.reduce((sum, [, w]) => sum + w, 0);
		links[from] = entries
			.map(([t, w]) => ({ to: t, weight: w / total }))
			.sort((x, y) => x.to.localeCompare(y.to));
	}

	return links;
}
