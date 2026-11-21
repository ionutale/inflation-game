import { clampView, globeRadius, type View } from './projection';

export interface Pointer {
	id: number;
	x: number;
	y: number;
}

export interface GestureState {
	pointers: Pointer[];
	view: View;
}

export function tapDistance(a: Pointer, b: Pointer): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * One finger's worth of rotation. A pixel at the globe's surface is worth
 * `180 / radius` degrees, so the land tracks the finger exactly at every zoom —
 * `radius` already carries the zoom.
 */
function rotateBy(view: View, dx: number, dy: number): View {
	const perPixel = 180 / globeRadius(view);
	return clampView({
		...view,
		rotation: {
			lambda: view.rotation.lambda + dx * perPixel,
			phi: view.rotation.phi - dy * perPixel,
		},
	});
}

function midpoint(pointers: Pointer[]): { x: number; y: number } {
	const sum = pointers.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
	return { x: sum.x / pointers.length, y: sum.y / pointers.length };
}

export function beginGesture(state: GestureState, p: Pointer): GestureState {
	const pointers = [...state.pointers.filter((existing) => existing.id !== p.id), p];
	return { ...state, pointers };
}

export function moveGesture(state: GestureState, p: Pointer): GestureState {
	const index = state.pointers.findIndex((existing) => existing.id === p.id);
	if (index === -1) return state;

	const before = state.pointers;
	const after = before.map((existing, i) => (i === index ? p : existing));

	const from = midpoint(before);
	const to = midpoint(after);
	let view = rotateBy(state.view, to.x - from.x, to.y - from.y);

	if (before.length >= 2) {
		const pinchFrom = tapDistance(before[0], before[1]);
		const pinchTo = tapDistance(after[0], after[1]);
		if (pinchFrom > 0 && pinchTo > 0) {
			view = clampView({ ...view, zoom: view.zoom * (pinchTo / pinchFrom) });
		}
	}

	return { pointers: after, view };
}

export function endGesture(state: GestureState, p: Pointer): GestureState {
	const pointers = state.pointers.filter((existing) => existing.id !== p.id);
	return { pointers, view: state.view };
}
