import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import CountryStub from './CountryStub.svelte';

describe('CountryStub', () => {
	it('shows the selected country and clears it on close', async () => {
		const onclose = vi.fn();
		render(CountryStub, { name: 'Argentina', region: 'americas', tier: 1, onclose });
		expect(screen.getByTestId('country-name')).toHaveTextContent('Argentina');
		expect(screen.getByTestId('country-region')).toHaveTextContent('americas');
		expect(screen.getByTestId('country-tier')).toHaveTextContent('1');
		await userEvent.click(screen.getByTestId('country-close'));
		expect(onclose).toHaveBeenCalledOnce();
	});
});
