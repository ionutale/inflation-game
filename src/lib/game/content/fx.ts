import type { FxRegime } from '../types';

/**
 * Who actually controls their own money.
 *
 * Names are the atlas spellings — this map is filtered against `COUNTRIES`,
 * and a test fails if a name here does not exist on the map. Hong Kong,
 * Bahrain and Malta are absent from this world, so they are absent here.
 */
const EURO: string[] = [
	'Austria',
	'Belgium',
	'Croatia',
	'Cyprus',
	'Estonia',
	'Finland',
	'France',
	'Germany',
	'Greece',
	'Ireland',
	'Italy',
	'Latvia',
	'Lithuania',
	'Luxembourg',
	'Netherlands',
	'Portugal',
	'Slovakia',
	'Slovenia',
	'Spain',
	// Unilateral users: they hold the euro without a seat at the table.
	'Kosovo',
	'Montenegro'
];

const DOLLARIZED: string[] = ['Ecuador', 'El Salvador', 'Panama', 'Zimbabwe', 'Timor-Leste'];

const PEGGED: string[] = [
	'Denmark',
	'Saudi Arabia',
	'United Arab Emirates',
	'Qatar',
	'Kuwait',
	'Oman',
	'Jordan',
	'Bulgaria',
	'Bosnia and Herz.'
];

function build(): Record<string, FxRegime> {
	const map: Record<string, FxRegime> = {};
	for (const name of EURO) map[name] = 'euro';
	for (const name of DOLLARIZED) map[name] = 'dollarized';
	for (const name of PEGGED) map[name] = 'peg';
	return map;
}

export const FX_REGIME: Readonly<Record<string, FxRegime>> = Object.freeze(build());

/** Everyone else floats; the default is the world's most common regime. */
export function regimeOf(country: string): FxRegime {
	return FX_REGIME[country] ?? 'float';
}
