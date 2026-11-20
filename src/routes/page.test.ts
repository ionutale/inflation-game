import { render, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import Page from './+page.svelte';

type TestWindow = Window & {
	__print?: { select: (name: string | null) => void; selected: () => string | null };
};

describe('page', () => {
	it('renders the globe surface', () => {
		render(Page);
		expect(screen.getByTestId('globe-canvas')).toBeInTheDocument();
	});

	it('shows the selected country and clears it when the selection is dropped', async () => {
		render(Page);
		await tick();

		const w = window as TestWindow;
		w.__print!.select('Argentina');
		await tick();
		expect(screen.getByTestId('country-stub')).toBeInTheDocument();
		expect(screen.getByTestId('country-name')).toHaveTextContent('Argentina');

		w.__print!.select(null);
		await tick();
		expect(screen.queryByTestId('country-stub')).not.toBeInTheDocument();
	});
});
