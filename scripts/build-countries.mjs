import { writeFileSync } from 'node:fs';
import topology from 'world-atlas/countries-110m.json' with { type: 'json' };

const regions = {
	americas: [
		'Argentina', 'Bahamas', 'Belize', 'Bolivia', 'Brazil', 'Canada', 'Chile', 'Colombia',
		'Costa Rica', 'Cuba', 'Dominican Rep.', 'Ecuador', 'El Salvador', 'Falkland Is.',
		'Greenland', 'Guatemala', 'Guyana', 'Haiti', 'Honduras', 'Jamaica', 'Mexico',
		'Nicaragua', 'Panama', 'Paraguay', 'Peru', 'Puerto Rico', 'Suriname',
		'Trinidad and Tobago', 'United States of America', 'Uruguay', 'Venezuela'
	],
	europe: [
		'Albania', 'Austria', 'Belarus', 'Belgium', 'Bosnia and Herz.', 'Bulgaria', 'Croatia',
		'Cyprus', 'Czechia', 'Denmark', 'Estonia', 'Finland', 'France', 'Germany', 'Greece',
		'Hungary', 'Iceland', 'Ireland', 'Italy', 'Kosovo', 'Latvia', 'Lithuania', 'Luxembourg',
		'Macedonia', 'Moldova', 'Montenegro', 'N. Cyprus', 'Netherlands', 'Norway', 'Poland',
		'Portugal', 'Romania', 'Russia', 'Serbia', 'Slovakia', 'Slovenia', 'Spain', 'Sweden',
		'Switzerland', 'Turkey', 'Ukraine', 'United Kingdom'
	],
	africa: [
		'Algeria', 'Angola', 'Benin', 'Botswana', 'Burkina Faso', 'Burundi', 'Cameroon',
		'Central African Rep.', 'Chad', 'Congo', "Côte d'Ivoire", 'Dem. Rep. Congo', 'Djibouti',
		'Egypt', 'Eq. Guinea', 'Eritrea', 'Ethiopia', 'Gabon', 'Gambia', 'Ghana', 'Guinea',
		'Guinea-Bissau', 'Kenya', 'Lesotho', 'Liberia', 'Libya', 'Madagascar', 'Malawi', 'Mali',
		'Mauritania', 'Morocco', 'Mozambique', 'Namibia', 'Niger', 'Nigeria', 'Rwanda',
		'S. Sudan', 'Senegal', 'Sierra Leone', 'Somalia', 'Somaliland', 'South Africa', 'Sudan',
		'Tanzania', 'Togo', 'Tunisia', 'Uganda', 'W. Sahara', 'Zambia', 'Zimbabwe', 'eSwatini'
	],
	asia: [
		'Afghanistan', 'Armenia', 'Azerbaijan', 'Bangladesh', 'Bhutan', 'Brunei', 'Cambodia',
		'China', 'Georgia', 'India', 'Indonesia', 'Iran', 'Iraq', 'Israel', 'Japan', 'Jordan',
		'Kazakhstan', 'Kuwait', 'Kyrgyzstan', 'Laos', 'Lebanon', 'Malaysia', 'Mongolia',
		'Myanmar', 'Nepal', 'North Korea', 'Oman', 'Pakistan', 'Palestine', 'Philippines',
		'Qatar', 'Saudi Arabia', 'South Korea', 'Sri Lanka', 'Syria', 'Taiwan', 'Tajikistan',
		'Thailand', 'Timor-Leste', 'Turkmenistan', 'United Arab Emirates', 'Uzbekistan',
		'Vietnam', 'Yemen'
	],
	oceania: [
		'Australia', 'Fiji', 'Fr. S. Antarctic Lands', 'New Caledonia', 'New Zealand',
		'Papua New Guinea', 'Solomon Is.', 'Vanuatu'
	]
};

const tier1 = [
	'United States of America', 'China', 'Germany', 'Japan', 'India', 'United Kingdom',
	'France', 'Brazil', 'Italy', 'Canada', 'Switzerland', 'Turkey'
];

const tier2 = new Set([
	'Argentina', 'Australia', 'Austria', 'Belgium', 'Chile', 'Colombia', 'Czechia',
	'Denmark', 'Egypt', 'Finland', 'Greece', 'Hungary', 'Indonesia', 'Iran', 'Ireland',
	'Israel', 'Kazakhstan', 'Malaysia', 'Mexico', 'Netherlands', 'New Zealand', 'Nigeria',
	'Norway', 'Pakistan', 'Peru', 'Philippines', 'Poland', 'Portugal', 'Romania', 'Russia',
	'Saudi Arabia', 'South Africa', 'South Korea', 'Spain', 'Sweden', 'Taiwan', 'Thailand',
	'Ukraine', 'United Arab Emirates', 'Vietnam', 'Bangladesh', 'Ethiopia', 'Kenya',
	'Morocco', 'Algeria', 'Iraq', 'Qatar', 'Kuwait', 'Ecuador', 'Venezuela', 'Uzbekistan',
	'Myanmar', 'Sri Lanka', 'Ghana', 'Tanzania', 'Angola', 'Sudan', 'Libya', 'Cuba',
	'Belarus', 'Bulgaria', 'Croatia', 'Slovakia', 'Slovenia', 'Serbia'
]);

const geometryNames = Object.values(topology.objects.countries.geometries)
	.map((g) => g.properties.name)
	.filter((name) => name !== 'Antarctica');

const byName = new Map(geometryNames.map((name) => [name, null]));
const assigned = new Map();

for (const [region, names] of Object.entries(regions)) {
	for (const name of names) {
		if (!byName.has(name)) throw new Error(`region map has unknown country: ${name}`);
		if (assigned.has(name)) throw new Error(`country assigned twice: ${name}`);
		assigned.set(name, region);
	}
}

const missing = geometryNames.filter((name) => !assigned.has(name));
if (missing.length) throw new Error(`no region for: ${missing.join(', ')}`);

const rows = [...geometryNames]
	.sort((a, b) => a.localeCompare(b))
	.map((name) => ({ name, region: assigned.get(name), tier: tier1.includes(name) ? 1 : tier2.has(name) ? 2 : 3 }));

const body = rows
	.map((r) => `\t{ name: ${JSON.stringify(r.name)}, region: '${r.region}', tier: ${r.tier} }`)
	.join(',\n');

const file = `/**
 * Country rows for PRINT.
 *
 * \`name\` is the feature name in \`world-atlas/countries-110m.json\`, and it is the
 * primary key joining content to geometry. Do not "fix" spellings — the parity
 * test in \`src/lib/render/geometry.test.ts\` compares them exactly.
 *
 * Antarctica is excluded: it has no economy to inflate.
 */
export type Region = 'americas' | 'europe' | 'africa' | 'asia' | 'oceania';

export interface CountryRow {
\tname: string;
\tregion: Region;
\ttier: 1 | 2 | 3;
}

export const COUNTRIES: readonly CountryRow[] = [
${body}
];
`;

writeFileSync(new URL('../src/lib/game/content/countries.ts', import.meta.url), file);
console.log(`wrote ${rows.length} countries`);
