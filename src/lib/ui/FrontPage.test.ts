import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyWorld } from '../game/world';
import FrontPage from './FrontPage.svelte';

const withEvents = () => ({
	...createEmptyWorld(3),
	day: 60,
	events: [
		{ day: 10, kind: 'phase' as const, country: 'Argentina', note: 'acute' },
		{ day: 40, kind: 'default' as const, country: 'Chile', note: 'default' }
	]
});

describe('FrontPage', () => {
	it('prints the run as a newspaper, newest first', () => {
		render(FrontPage, { world: withEvents(), onclose: () => {} });
		const items = screen.getAllByRole('listitem');
		expect(items).toHaveLength(2);
		expect(items[0]).toHaveTextContent('Chile');
		expect(items[1]).toHaveTextContent('Argentina');
	});

	it('names the currency that died worst', () => {
		const world = createEmptyWorld(3);
		world.countries['Argentina'].fx = 500;
		world.countries['Chile'].fx = 250;
		render(FrontPage, { world, onclose: () => {} });
		const line = screen.getByTestId('worst-currency');
		expect(line).toHaveTextContent('Argentina');
		expect(line).toHaveTextContent('80%');
	});

	it('says so when nothing has happened, and closes', async () => {
		const onclose = vi.fn();
		render(FrontPage, { world: createEmptyWorld(1), onclose });
		expect(screen.getByText(/Nothing has happened yet/)).toBeInTheDocument();
		await userEvent.click(screen.getByTestId('front-page-close'));
		expect(onclose).toHaveBeenCalledOnce();
	});
});
