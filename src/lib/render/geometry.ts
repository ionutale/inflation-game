import { feature } from 'topojson-client';

export interface CountryGeometry {
	/** Feature name from the 110m TopoJSON — the same string used in `COUNTRIES`. */
	name: string;
	/** Each polygon is `[exterior, ...holes]`, in [lon, lat] degrees. */
	polygons: [number, number][][][];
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
 *
 * Interior rings are kept: South Africa's hole is Lesotho, and dropping it
 * would paint over a country that must stay selectable.
 */
let cached: Promise<CountryGeometry[]> | null = null;

/** Parsed once per page load: the globe and the simulation both need it. */
export function loadGeometry(): Promise<CountryGeometry[]> {
	return (cached ??= parseGeometry());
}

async function parseGeometry(): Promise<CountryGeometry[]> {
	const topology = (await import('world-atlas/countries-110m.json')).default as unknown as TopologyLike;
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

		const polygons: [number, number][][][] = [];
		if (f.geometry.type === 'Polygon') {
			polygons.push(f.geometry.coordinates);
		} else {
			for (const polygon of f.geometry.coordinates) polygons.push(polygon);
		}
		countries.push({ name, polygons });
	}

	return countries.sort((a, b) => a.name.localeCompare(b.name));
}
