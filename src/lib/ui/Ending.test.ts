import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyWorld } from '../game/world';
import Ending from './Ending.svelte';

const world = () => createEmptyWorld(1);

describe('Ending', () => {
	it.each([
		['win', 'The Denomination'],
		['lose', 'The New Money'],
		['stagnant', 'Transitory Forever']
	] as const)('gives %s its own heading', (outcome, title) => {
		render(Ending, { outcome, world: world(), onrestart: () => {} });
		expect(screen.getByTestId('ending-title')).toHaveTextContent(title);
	});

	it('shows the run and offers a new one', async () => {
		const onrestart = vi.fn();
		render(Ending, { outcome: 'lose', world: world(), onrestart });
		expect(screen.getByText('Day 0')).toBeInTheDocument();
		await userEvent.click(screen.getByTestId('ending-restart'));
		expect(onrestart).toHaveBeenCalledOnce();
	});
});
