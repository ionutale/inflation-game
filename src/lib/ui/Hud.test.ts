import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { COUNTRIES } from '../game/content/countries';
import { statsFor } from '../game/content/stats';
import { createWorld } from '../game/world';
import Hud from './Hud.svelte';

function sampleWorld() {
	const world = createWorld({
		seed: 1,
		countries: COUNTRIES,
		links: {} as never,
		stats: (name) => statsFor(name, 1, 1)
	});
	world.day = 214;
	world.money = 4.2;
	world.credibility = 38;
	// GDP weights sum to one, so a uniform perceived rate is also the average.
	for (const country of Object.values(world.countries)) country.perceivedInflation = 6.4;
	return world;
}

describe('Hud', () => {
	it('shows the world numbers', () => {
		render(Hud, { world: sampleWorld(), speed: 1, onset: () => {}, onhelp: () => {} });
		expect(screen.getByTestId('hud-cpi')).toHaveTextContent('6.4%');
		expect(screen.getByTestId('hud-day')).toHaveTextContent('214');
		expect(screen.getByTestId('hud-credibility')).toHaveTextContent('38');
	});

	it('changes speed when a control is pressed', async () => {
		const onset = vi.fn();
		render(Hud, { world: sampleWorld(), speed: 1, onset, onhelp: () => {} });
		await userEvent.click(screen.getByTestId('speed-4'));
		expect(onset).toHaveBeenCalledWith(4);
	});

	it('asks for an explanation when a stat is tapped', async () => {
		const onhelp = vi.fn();
		render(Hud, { world: sampleWorld(), speed: 1, onset: () => {}, onhelp });
		await userEvent.click(screen.getByTestId('hud-cpi-help'));
		expect(onhelp).toHaveBeenCalledWith('cpi');
		await userEvent.click(screen.getByTestId('hud-credibility-help'));
		expect(onhelp).toHaveBeenCalledWith('credibility');
	});

	it('marks the active speed for assistive technology', () => {
		render(Hud, { world: sampleWorld(), speed: 2, onset: () => {}, onhelp: () => {} });
		expect(screen.getByTestId('speed-2')).toHaveAttribute('aria-pressed', 'true');
		expect(screen.getByTestId('speed-1')).toHaveAttribute('aria-pressed', 'false');
	});
});
