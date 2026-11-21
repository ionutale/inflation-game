import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { CountryState } from '../game/types';
import { COUNTRIES } from '../game/content/countries';
import { statsFor } from '../game/content/stats';
import { createWorld } from '../game/world';
import Dossier from './Dossier.svelte';

function fixture(over: Partial<CountryState> = {}): CountryState {
	const world = createWorld({
		seed: 1,
		countries: COUNTRIES,
		links: {} as never,
		stats: (name) => statsFor(name, 1, 1)
	});
	return { ...world.countries['Argentina'], ...over };
}

const row = COUNTRIES.find((c) => c.name === 'Argentina')!;

describe('Dossier', () => {
	it('shows both inflation numbers', () => {
		render(Dossier, {
			row,
			state: fixture({ trueInflation: 248, perceivedInflation: 61, capture: 0.6 }),
			onpush: () => {},
			onclose: () => {},
			money: 100
		});
		expect(screen.getByTestId('dossier-true')).toHaveTextContent('248');
		expect(screen.getByTestId('dossier-perceived')).toHaveTextContent('61');
		expect(screen.getByTestId('dossier-name')).toHaveTextContent('Argentina');
	});

	it('shows the dread number in months, and hides it when there is no rate', () => {
		render(Dossier, {
			row,
			state: fixture({ collapseInDays: 90 }),
			onpush: () => {},
			onclose: () => {},
			money: 100
		});
		expect(screen.getByTestId('dossier-collapse')).toHaveTextContent('3 months');
	});

	it('reports the amount a push button was given', async () => {
		const onpush = vi.fn();
		render(Dossier, { row, state: fixture(), onpush, onclose: () => {}, money: 100 });
		await userEvent.click(screen.getByTestId('push-5'));
		expect(onpush).toHaveBeenCalledWith(5);
	});

	it('hides the true number until the statistics office is captured', () => {
		render(Dossier, {
			row,
			state: fixture({ trueInflation: 248, perceivedInflation: 61, capture: 0 }),
			onpush: () => {},
			onclose: () => {},
			money: 100
		});
		expect(screen.getByTestId('dossier-true')).not.toHaveTextContent('248');
		expect(screen.getByTestId('dossier-perceived')).toHaveTextContent('61');
	});

	it('disables a push the treasury cannot afford', () => {
		render(Dossier, {
			row,
			state: fixture(),
			onpush: () => {},
			onclose: () => {},
			money: 2
		});
		expect(screen.getByTestId('push-5')).toBeDisabled();
		expect(screen.getByTestId('push-1')).toBeEnabled();
	});

	it('disables pushing into a country that has already fallen', () => {
		render(Dossier, {
			row,
			state: fixture({ phase: 'fallen' }),
			onpush: () => {},
			onclose: () => {},
			money: 100
		});
		expect(screen.getByTestId('push-1')).toBeDisabled();
	});
});
