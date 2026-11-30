import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import Page from './+page.svelte';

const testApi = () => window.__print!;

async function ready(): Promise<void> {
	await vi.waitFor(() => expect(testApi()?.ready()).toBe(true));
}

function tapAt(canvas: Element, point: { x: number; y: number }): void {
	fireEvent.pointerDown(canvas, { clientX: point.x, clientY: point.y, playerX: point.x });
	fireEvent.pointerUp(canvas, { clientX: point.x, clientY: point.y });
}

describe('page', () => {
	it('renders the globe surface', () => {
		render(Page);
		expect(screen.getByTestId('globe-canvas')).toBeInTheDocument();
	});

	it('shows the selected country and clears it when the selection is dropped', async () => {
		render(Page);
		await tick();

		testApi().select('Argentina');
		await tick();
		expect(screen.getByTestId('dossier')).toBeInTheDocument();
		expect(screen.getByTestId('dossier-name')).toHaveTextContent('Argentina');

		testApi().select(null);
		// The dossier leaves on a transition, so removal is a frame away.
		await waitFor(() => expect(screen.queryByTestId('dossier')).not.toBeInTheDocument());
	});

	it('selects a small country from a single tap at 1x zoom', async () => {
		render(Page);
		await ready();
		const canvas = screen.getByTestId('globe-canvas');
		const point = testApi().projectCountry('Luxembourg');
		expect(point.visible).toBe(true);

		tapAt(canvas, point);
		await tick();
		expect(screen.getByTestId('dossier-name')).toHaveTextContent('Luxembourg');
	});

	it('ignores a cancelled pointer instead of treating it as a tap', async () => {
		render(Page);
		await ready();
		const canvas = screen.getByTestId('globe-canvas');
		const point = testApi().projectCountry('Luxembourg');

		testApi().select('Algeria');
		await tick();
		fireEvent.pointerDown(canvas, { clientX: point.x, clientY: point.y });
		fireEvent.pointerCancel(canvas, { clientX: point.x, clientY: point.y });
		await tick();
		expect(screen.getByTestId('dossier-name')).toHaveTextContent('Algeria');
	});

	it('cancels an in-flight camera move when the finger lands again', async () => {
		render(Page);
		await ready();
		const canvas = screen.getByTestId('globe-canvas');
		const cancel = vi.spyOn(window, 'cancelAnimationFrame');

		tapAt(canvas, testApi().projectCountry('Brazil'));
		await tick();
		// A deliberate second choice, not a double tap.
		await new Promise((resolve) => setTimeout(resolve, 320));
		tapAt(canvas, testApi().projectCountry('Algeria'));
		await tick();

		expect(cancel).toHaveBeenCalled();
		expect(screen.getByTestId('dossier-name')).toHaveTextContent('Algeria');
	});
});
