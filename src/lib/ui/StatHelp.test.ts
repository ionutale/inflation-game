import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyWorld } from '../game/world';
import StatHelp from './StatHelp.svelte';

const world = (over: { cpi?: number; credibility?: number } = {}) => {
	const w = createEmptyWorld(1);
	for (const country of Object.values(w.countries)) country.perceivedInflation = over.cpi ?? 3;
	w.credibility = over.credibility ?? 90;
	return w;
};

describe('StatHelp', () => {
	it('explains CPI and gives the player a job', () => {
		render(StatHelp, { stat: 'cpi', world: world(), onclose: () => {} });
		expect(screen.getByTestId('stat-help-title')).toHaveTextContent('CPI');
		expect(screen.getByTestId('stat-help-mission').textContent?.length).toBeGreaterThan(20);
		expect(screen.getByText(/published/i)).toBeInTheDocument();
	});

	it('explains credibility differently', () => {
		render(StatHelp, { stat: 'credibility', world: world(), onclose: () => {} });
		expect(screen.getByTestId('stat-help-title')).toHaveTextContent('Credibility');
		expect(screen.getByText(/new currency/i)).toBeInTheDocument();
	});

	it('shows CPI now and the line it is judged against', () => {
		render(StatHelp, { stat: 'cpi', world: world({ cpi: 11.1 }), onclose: () => {} });
		expect(screen.getByTestId('stat-help-now')).toHaveTextContent('11.1%');
		expect(screen.getByTestId('stat-help-target')).toHaveTextContent('5.0%');
		expect(screen.getByTestId('stat-help-verdict')).toHaveTextContent('Outside');
	});

	it('shows credibility now and its floor', () => {
		render(StatHelp, { stat: 'credibility', world: world({ credibility: 25 }), onclose: () => {} });
		expect(screen.getByTestId('stat-help-now')).toHaveTextContent('25');
		expect(screen.getByTestId('stat-help-target')).toHaveTextContent('40');
		expect(screen.getByTestId('stat-help-verdict')).toHaveTextContent('Outside');
	});

	it('closes', async () => {
		const onclose = vi.fn();
		render(StatHelp, { stat: 'cpi', world: world(), onclose });
		await userEvent.click(screen.getByTestId('stat-help-close'));
		expect(onclose).toHaveBeenCalledOnce();
	});
});
