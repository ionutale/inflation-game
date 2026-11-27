import { TEMPLATES } from './content/headlines';
import type { WorldEvent, WorldState } from './types';

function fill(template: string, country: string, n: number): string {
	return template.replaceAll('{country}', country).replaceAll('{n}', String(Math.max(2, n)));
}

/**
 * A headline for an event, chosen deterministically from the run's seed and day,
 * so a reload of the same day reads the same newspaper.
 */
export function headlineFor(world: WorldState, event: WorldEvent): string {
	const pool =
		TEMPLATES[event.note as keyof typeof TEMPLATES] ??
		TEMPLATES[event.kind === 'default' ? 'default' : 'warming'];
	// A character sum spreads countries across templates evenly; hashing on
	// (country, day) alone sent most day-zero events to the same line.
	let sum = 0;
	for (const ch of event.country) sum = (sum * 31 + ch.charCodeAt(0)) % 100003;
	const index = (sum + event.day + world.seed) % pool.length;
	const template = pool[index];
	return fill(template, event.country, event.day % 12);
}

/** The line under the map: the freshest event, or a calm wire report. */
export function tickerLine(world: WorldState): string {
	const latest = world.events.at(-1);
	if (latest) return headlineFor(world, latest);
	const worst = Object.values(world.countries).sort(
		(a, b) => b.perceivedInflation - a.perceivedInflation
	)[0];
	return worst ? fill(TEMPLATES.world[0], worst.id, world.day % 12) : '';
}
