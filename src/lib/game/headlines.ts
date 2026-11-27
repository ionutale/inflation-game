import { TEMPLATES } from './content/headlines';
import { uniformFrom } from './rng';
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
	const index = Math.floor(uniformFrom(world.seed + event.day, event.country) * pool.length);
	const template = pool[Math.min(pool.length - 1, index)];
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
