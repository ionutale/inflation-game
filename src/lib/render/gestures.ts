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

export interface Velocity {
	/** Degrees of longitude per millisecond. */
	lambda: number;
	/** Degrees of latitude per millisecond. */
	phi: number;
}

export interface MomentumStep {
	view: View;
	velocity: Velocity;
	done: boolean;
}

/** Fraction of velocity that survives every 16ms of coasting. */
export const MOMENTUM_DECAY = 0.94;
/** Below this the globe is considered at rest, in degrees per millisecond. */
export const MOMENTUM_STOP = 0.02;
/** A fling faster than this is clamped, so a stray swipe cannot spin the world. */
export const MOMENTUM_MAX = 0.6;

export function tapDistance(a: Pointer, b: Pointer): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

/**
 * Degrees of longitude per screen pixel at the equator.
 *
 * The globe turns by `dx / radius` **radians**, which is `dx / radius × 180/π`
 * degrees. Using 180 instead of 180/π makes the surface move π× faster than the
 * finger, which is what makes the drag feel like a scrollbar rather than a ball.
 */
export function degreesPerPixel(view: View): number {
	return 180 / Math.PI / globeRadius(view);
}

function rotateBy(view: View, dx: number, dy: number): View {
	const perPixel = degreesPerPixel(view);
	return clampView({
		...view,
		rotation: {
			lambda: view.rotation.lambda + dx * perPixel,
			phi: view.rotation.phi - dy * perPixel
		}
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

/**
 * Converts a pointer's travel into world velocity, using the same scale as the
 * drag, so the coast continues at the speed the finger left it.
 */
export function flingVelocity(
	view: View,
	dx: number,
	dy: number,
	dtMs: number
): Velocity {
	if (dtMs <= 0) return { lambda: 0, phi: 0 };
	const perPixel = degreesPerPixel(view);
	const lambda = clamp((dx * perPixel) / dtMs, -MOMENTUM_MAX, MOMENTUM_MAX);
	const phi = clamp((-dy * perPixel) / dtMs, -MOMENTUM_MAX, MOMENTUM_MAX);
	return { lambda, phi };
}

function clamp(value: number, min: number, max: number): number {
	if (!Number.isFinite(value)) return 0;
	return Math.min(max, Math.max(min, value));
}

/**
 * One frame of coasting. Exponential decay in time, so the same decay holds at
 * 60Hz and 120Hz, and a hard stop below `MOMENTUM_STOP` so the globe settles.
 */
export function stepMomentum(view: View, velocity: Velocity, dtMs: number): MomentumStep {
	const speed = Math.hypot(velocity.lambda, velocity.phi);
	if (speed < MOMENTUM_STOP) {
		return { view, velocity: { lambda: 0, phi: 0 }, done: true };
	}

	const decay = Math.pow(MOMENTUM_DECAY, dtMs / 16);
	const next: Velocity = { lambda: velocity.lambda * decay, phi: velocity.phi * decay };

	const moved = clampView({
		...view,
		rotation: {
			lambda: view.rotation.lambda + next.lambda * dtMs,
			phi: view.rotation.phi + next.phi * dtMs
		}
	});

	const settled = Math.hypot(next.lambda, next.phi) < MOMENTUM_STOP;
	return {
		view: moved,
		velocity: settled ? { lambda: 0, phi: 0 } : next,
		done: settled
	};
}
