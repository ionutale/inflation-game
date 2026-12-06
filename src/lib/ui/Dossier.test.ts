import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { COUNTRIES } from '../game/content/countries';
import { statsFor } from '../game/content/stats';
import type { CountryState } from '../game/types';
import { createWorld } from '../game/world';
import Dossier from './Dossier.svelte';
import { sfx } from '../audio/sound';

vi.mock('../audio/sound', () => ({ sfx: vi.fn() }));

const row = COUNTRIES.find((c) => c.name === 'Argentina')!;

function fixture(over: Partial<CountryState> = {}): CountryState {
	const world = createWorld({
		seed: 1,
		countries: COUNTRIES,
		links: {} as never,
		stats: (name) => statsFor(name, 1, 1)
	});
	return { ...world.countries['Argentina'], ...over };
}

function setup(over: Partial<CountryState> = {}, extra: Record<string, unknown> = {}) {
	return render(Dossier, {
		row,
		country: fixture(over),
		onpush: () => true,
		onclose: () => {},
		onevolve: () => {},
		oncapture: () => true,
		onability: () => true,
		money: 100,
		income: 12.4,
		credibility: 80,
		lost: false,
		...extra
	});
}

describe('Dossier', () => {
	it('always shows both the published number and the truth — you are the rot', () => {
		setup({ trueInflation: 248, perceivedInflation: 61, capture: 0.6 });
		expect(screen.getByTestId('dossier-perceived')).toHaveTextContent('61');
		expect(screen.getByTestId('dossier-true')).toHaveTextContent('248');
		expect(screen.getByTestId('dossier-hidden')).toHaveTextContent('75%');
	});

	it('says nothing is hidden when nothing is', () => {
		setup({ trueInflation: 40, perceivedInflation: 40, capture: 0 });
		expect(screen.getByTestId('dossier-hidden')).toHaveTextContent('Nothing hidden');
	});

	it('explains where money comes from', () => {
		setup();
		expect(screen.getByTestId('dossier-treasury')).toHaveTextContent('$100.0B');
		expect(screen.getByTestId('dossier-income')).toHaveTextContent('+$12.4B/day');
		expect(screen.getByText(/countries that are already inflating/i)).toBeInTheDocument();
	});

	it('shows the whole road and where the country is on it', () => {
		setup({ phase: 'acute' });
		const ladder = screen.getByTestId('phase-ladder');
		expect(ladder.querySelectorAll('li')).toHaveLength(6);
		expect(screen.getByTestId('phase-acute')).toHaveAttribute('aria-current', 'step');
		expect(screen.getByTestId('phase-calm')).not.toHaveAttribute('aria-current');
		expect(screen.getByTestId('phase-next')).toHaveTextContent('run');
	});

	it('says there is nothing left once a country has fallen', () => {
		setup({ phase: 'fallen' });
		expect(screen.getByTestId('phase-next')).toHaveTextContent('Nothing left');
	});

	it('shows how far the currency has fallen, with no premium under a float', () => {
		setup({ fx: 270, officialFx: 270, fxRegime: 'float' });
		expect(screen.getByTestId('dossier-fx')).toHaveTextContent('−63%');
		expect(screen.getByTestId('dossier-regime')).toHaveTextContent('float');
		expect(screen.queryByTestId('dossier-premium')).not.toBeInTheDocument();
	});

	it('shows what the bank believes, charges and owes', () => {
		setup({
			expectedInflation: 48,
			policyRate: 12,
			debtToGdp: 118,
			currencyPressure: 0.4,
			cbIndependence: 0.8
		});
		expect(screen.getByTestId('dossier-expected')).toHaveTextContent('48%');
		expect(screen.getByTestId('dossier-policy')).toHaveTextContent('12%');
		expect(screen.getByTestId('dossier-real')).toHaveTextContent('−36%');
		expect(screen.getByTestId('dossier-debt')).toHaveTextContent('118%');
		expect(screen.getByTestId('dossier-interest')).toHaveTextContent('%');
		expect(screen.queryByTestId('dossier-captured')).not.toBeInTheDocument();
	});

	it('says the bank has been captured when it has', () => {
		setup({ expectedInflation: 200, policyRate: 5, cbIndependence: 0.35 });
		expect(screen.getByTestId('dossier-captured')).toHaveTextContent('captured');
		expect(screen.getByTestId('dossier-real')).toHaveTextContent('−195%');
	});

	it('shows the labour market in one line', () => {
		setup({ unemployment: 12, outputGap: -3 });
		expect(screen.getByTestId('dossier-unemployment')).toHaveTextContent('12%');
		expect(screen.getByTestId('dossier-output')).toHaveTextContent('−3% below potential');
	});

	it('says when the economy is running hot', () => {
		setup({ unemployment: 4, outputGap: 4 });
		expect(screen.getByTestId('dossier-output')).toHaveTextContent('+4% above potential');
	});

	it('says when the economy is at potential', () => {
		setup({ unemployment: 5, outputGap: 0 });
		expect(screen.getByTestId('dossier-output')).toHaveTextContent('at potential');
	});

	it('shows the official lie when a peg is defended', () => {
		setup({ fx: 120, officialFx: 100, fxRegime: 'peg' });
		expect(screen.getByTestId('dossier-regime')).toHaveTextContent('peg');
		expect(screen.getByTestId('dossier-premium')).toHaveTextContent('+20%');
	});

	it('shows the euro as one shared currency with no premium', () => {
		setup({ fx: 118, officialFx: 118, fxRegime: 'euro' });
		expect(screen.getByTestId('dossier-regime')).toHaveTextContent('euro');
		expect(screen.queryByTestId('dossier-premium')).not.toBeInTheDocument();
	});

	it('cannot be printed into when the economy uses someone else’s money', () => {
		setup({ fxRegime: 'dollarized', dollarization: 1 });
		expect(screen.getByTestId('push-small')).toBeDisabled();
		expect(screen.getByTestId('push-big')).toBeDisabled();
		expect(screen.getByTestId('dossier-push-hint')).toHaveTextContent('no currency of its own');
	});

	it('shows a dollarised economy as fully foreign', () => {
		setup({ fx: 100, officialFx: 100, fxRegime: 'dollarized', dollarization: 1 });
		expect(screen.getByTestId('dossier-regime')).toHaveTextContent('dollarized');
		expect(screen.getByTestId('dossier-dollarization')).toHaveTextContent('100%');
	});

	it('turns each institution into a word, not just a number', () => {
		setup({ cbIndependence: 0.2, pressFreedom: 0.9 });
		expect(screen.getByTestId('inst-central-bank')).toHaveTextContent('captured');
		expect(screen.getByTestId('inst-press')).toHaveTextContent('free');
	});

	it('shows what buying influence actually buys', () => {
		setup({ capture: 0.25 });
		expect(screen.getByTestId('dossier-capture')).toHaveTextContent('25% captured');
		const button = screen.getByTestId('capture-statistics');
		expect(button).toHaveTextContent('+40% cover');
		expect(button).toHaveTextContent('$4.0B');
	});

	it('sounds the press for money, and the reward chime for influence', async () => {
		setup();
		await userEvent.click(screen.getByTestId('push-small'));
		expect(vi.mocked(sfx)).toHaveBeenCalledWith('print');
		await userEvent.click(screen.getByTestId('capture-governor'));
		expect(vi.mocked(sfx)).toHaveBeenCalledWith('confirm');
	});

	it('confirms an accepted action and explains a refusal', async () => {
		setup({ capture: 0.5 });
		await userEvent.click(screen.getByTestId('capture-governor'));
		expect(screen.getByTestId('dossier-note')).toHaveTextContent('+25% captured');
	});

	it('refuses with a reason instead of silence', async () => {
		setup({}, { oncapture: () => false });
		await userEvent.click(screen.getByTestId('capture-statistics'));
		expect(screen.getByTestId('dossier-note')).toHaveTextContent('Not affordable');
	});

	it('still answers when the store refuses, rather than going quiet', async () => {
		setup({}, { money: 3, onpush: () => false });
		await userEvent.click(screen.getByTestId('push-big'));
		expect(screen.getByTestId('dossier-note')).toHaveTextContent(/Not affordable|absorbing/);
	});

	it('is disabled only when the country itself is gone', () => {
		setup({}, { lost: true });
		expect(screen.getByTestId('push-small')).toBeDisabled();
	});

	it('shows an abandoned currency as unusable', () => {
		setup({}, { lost: true });
		expect(screen.getByTestId('dossier-phase')).toHaveTextContent('currency abandoned');
		expect(screen.getByTestId('push-small')).toBeDisabled();
	});
});
