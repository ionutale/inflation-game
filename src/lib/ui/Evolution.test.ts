import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyWorld } from '../game/world';
import Evolution from './Evolution.svelte';

describe('Evolution', () => {
	it('offers three branches and disables what cannot be bought', () => {
		const state = { ...createEmptyWorld(1), insight: 0 };
		render(Evolution, { state, onbuy: () => {}, onclose: () => {} });
		expect(screen.getByText('Transmission')).toBeInTheDocument();
		expect(screen.getByText('Narrative')).toBeInTheDocument();
		expect(screen.getByText('Institutions')).toBeInTheDocument();
		// Tier 1 nodes are free, tier 2 needs insight the player does not have.
		expect(screen.getByTestId('node-deficit-spending')).toBeEnabled();
		expect(screen.getByTestId('node-bond-monetization')).toBeDisabled();
	});

	it('marks an owned node and does not sell it twice', () => {
		const state = { ...createEmptyWorld(1), insight: 10, evolutions: ['deficit-spending'] };
		render(Evolution, { state, onbuy: () => {}, onclose: () => {} });
		expect(screen.getByTestId('node-deficit-spending')).toBeDisabled();
		expect(screen.getByTestId('node-deficit-spending-cost')).toHaveTextContent('✓');
	});

	it('reports the node the player bought', async () => {
		const onbuy = vi.fn();
		const state = { ...createEmptyWorld(1), insight: 5 };
		render(Evolution, { state, onbuy, onclose: () => {} });
		await userEvent.click(screen.getByTestId('node-deficit-spending'));
		expect(onbuy).toHaveBeenCalledWith('deficit-spending');
	});
});
