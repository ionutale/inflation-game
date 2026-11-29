import { fireEvent, render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULTS } from '../settings';
import Settings from './Settings.svelte';

const setup = (over: Record<string, unknown> = {}) =>
	render(Settings, {
		settings: { ...DEFAULTS },
		onchange: () => {},
		onclose: () => {},
		onrestart: () => {},
		...over
	});

describe('Settings', () => {
	it('reports a toggled preference', async () => {
		const onchange = vi.fn();
		setup({ onchange });
		await userEvent.click(screen.getByTestId('setting-sound'));
		expect(onchange).toHaveBeenCalledWith(expect.objectContaining({ sound: false }));
	});

	it('reports volume changes', async () => {
		const onchange = vi.fn();
		setup({ onchange });
		await fireEvent.input(screen.getByTestId('setting-volume'), { target: { value: '0.3' } });
		expect(onchange).toHaveBeenCalledWith(expect.objectContaining({ volume: 0.3 }));
	});

	it('can abandon the run and reset defaults', async () => {
		const onrestart = vi.fn();
		const onchange = vi.fn();
		setup({ onrestart, onchange });
		await userEvent.click(screen.getByTestId('settings-restart'));
		expect(onrestart).toHaveBeenCalledOnce();
		await userEvent.click(screen.getByTestId('settings-defaults'));
		expect(onchange).toHaveBeenCalledWith(DEFAULTS);
	});
});
