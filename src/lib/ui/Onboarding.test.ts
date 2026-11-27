import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import Onboarding from './Onboarding.svelte';

describe('Onboarding', () => {
	it('walks five steps and finishes', async () => {
		const ondone = vi.fn();
		render(Onboarding, { ondone });
		expect(screen.getByTestId('onboarding-step')).toHaveTextContent('1 / 5');
		for (let i = 0; i < 4; i++) await userEvent.click(screen.getByTestId('onboarding-next'));
		expect(screen.getByTestId('onboarding-step')).toHaveTextContent('5 / 5');
		await userEvent.click(screen.getByTestId('onboarding-next'));
		expect(ondone).toHaveBeenCalledOnce();
	});

	it('can be skipped at once', async () => {
		const ondone = vi.fn();
		render(Onboarding, { ondone });
		await userEvent.click(screen.getByTestId('onboarding-skip'));
		expect(ondone).toHaveBeenCalledOnce();
	});
});
