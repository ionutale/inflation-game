import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Start from './Start.svelte';

describe('Start', () => {
	it('will not begin until a country is chosen', async () => {
		const onstart = vi.fn();
		render(Start, { onstart });
		expect(screen.getByTestId('begin')).toBeDisabled();
		await userEvent.click(screen.getByTestId('origin-war'));
		await userEvent.click(screen.getByTestId('start-Argentina'));
		expect(screen.getByTestId('begin')).toBeEnabled();
		await userEvent.click(screen.getByTestId('begin'));
		expect(onstart).toHaveBeenCalledWith('war', 'Argentina');
	});

	it('offers a resume only when there is a save', () => {
		const { unmount } = render(Start, { onstart: () => {} });
		expect(screen.queryByTestId('resume')).toBeNull();
		unmount();
		render(Start, { onstart: () => {}, onresume: () => {}, canResume: true });
		expect(screen.getByTestId('resume')).toBeInTheDocument();
	});
});
