import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import StatHelp from './StatHelp.svelte';

describe('StatHelp', () => {
	it('explains CPI and gives the player a job', () => {
		render(StatHelp, { stat: 'cpi', onclose: () => {} });
		expect(screen.getByTestId('stat-help-title')).toHaveTextContent('CPI');
		expect(screen.getByTestId('stat-help-mission').textContent?.length).toBeGreaterThan(20);
		expect(screen.getByText(/published/i)).toBeInTheDocument();
	});

	it('explains credibility differently', () => {
		render(StatHelp, { stat: 'credibility', onclose: () => {} });
		expect(screen.getByTestId('stat-help-title')).toHaveTextContent('Credibility');
		expect(screen.getByText(/new currency/i)).toBeInTheDocument();
	});

	it('closes', async () => {
		const onclose = vi.fn();
		render(StatHelp, { stat: 'cpi', onclose });
		await userEvent.click(screen.getByTestId('stat-help-close'));
		expect(onclose).toHaveBeenCalledOnce();
	});
});
