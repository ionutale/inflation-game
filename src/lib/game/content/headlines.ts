import type { CountryPhase } from '../types';

/** Templates with `{country}` and `{n}` slots, grouped by the event they report. */
export const TEMPLATES: Record<CountryPhase | 'world', string[]> = {
	calm: ['{country}: prices stable, officials say, for now'],
	warming: [
		'{country} prices rise for the {n}th consecutive month',
		'{country} central bank calls the latest print "transitory"',
		'Households in {country} start buying ahead of the next print'
	],
	acute: [
		'{country} wages chase prices as indexation spreads',
		'Supermarket receipts in {country} spark a parliamentary inquiry',
		'{country} revises its inflation basket. Again.'
	],
	run: [
		'Capital flees {country} as reserves thin',
		'{country} imposes capital controls, calls them temporary',
		'Currency desks in {country} stop answering the phone'
	],
	default: ['{country} misses a payment; creditors form a queue', '{country} defaults. The statistics office is closed'],
	fallen: ['{country} abandons its currency', 'Nothing is priced in {country} any more'],
	world: [
		'IMF praises {country} for its "commitment to stability"',
		'Central bankers meet in Basel. Nothing is agreed',
		'Markets price in another quarter of transitory'
	]
};
