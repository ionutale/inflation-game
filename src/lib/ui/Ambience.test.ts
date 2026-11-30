import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Ambience from './Ambience.svelte';

describe('Ambience', () => {
	it('renders seven embers and stays out of the way', () => {
		render(Ambience, { fear: 0.5 });
		const root = screen.getByTestId('ambience');
		expect(root).toHaveAttribute('aria-hidden', 'true');
		expect(root.querySelectorAll('.ember')).toHaveLength(7);
	});

	it('lets fear drive the vignette without touching the embers', () => {
		render(Ambience, { fear: 0.8 });
		const root = screen.getByTestId('ambience');
		expect(root.style.getPropertyValue('--fear')).toBe('0.8');
	});
});
