import { feature } from 'topojson-client';

export interface CountryGeometry {
	/** Feature name from the 110m TopoJSON — the same string used in `COUNTRIES`. */
	name: string;
	/** Exterior rings only, in [lon, lat] degrees. Interior holes are dropped. */
	rings: [number, number][][];
}

interface TopologyLike {
	objects: { countries: unknown };
}

interface FeatureLike {
	properties: { name: string };
	geometry:
		| { type: 'Polygon'; coordinates: [number, number][][] }
		| { type: 'MultiPolygon'; coordinates: [number, number][][][] };
}

/**
 * The bundled world, at 110m resolution. Loaded lazily so the first paint does
 * not wait for geometry parsing, and so tests can await it.
 */
export async function loadGeometry(): Promise<CountryGeometry[]> {
	const topology = (await import('world-atlas/countries-110m.json'))
		.default as unknown as TopologyLike;
	// `feature` accepts a Topology and one of its objects; the JSON import is
	// untyped at this boundary, so the cast is the narrowest place to pay for it.
	const collection = feature(topology as never, topology.objects.countries as never) as unknown as {
		features: FeatureLike[];
	};

	const countries: CountryGeometry[] = [];
	for (const f of collection.features) {
		const name = f.properties.name;
		// Antarctica has no economy to inflate and no row in COUNTRIES.
		if (name === 'Antarctica') continue;

		const rings: [number, number][][] = [];
		if (f.geometry.type === 'Polygon') {
			rings.push(f.geometry.coordinates[0]);
		} else {
			for (const polygon of f.geometry.coordinates) rings.push(polygon[0]);
		}
		countries.push({ name, rings });
	}

	return countries.sort((a, b) => a.name.localeCompare(b.name));
}
