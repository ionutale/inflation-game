import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Page from './+page.svelte';

describe('page', () => {
	it('renders the globe surface', () => {
		render(Page);
		expect(screen.getByTestId('globe-canvas')).toBeInTheDocument();
	});
});
