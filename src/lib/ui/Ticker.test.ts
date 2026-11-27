import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Ticker from './Ticker.svelte';

describe('Ticker', () => {
	it('renders the line it is given', () => {
		render(Ticker, { line: 'Argentina prices rise for the 3th month' });
		expect(screen.getByTestId('ticker')).toHaveTextContent('Argentina');
	});
});
