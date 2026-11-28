/** A second tap this soon, this close, is a double tap — not a new choice. */
export const DOUBLE_TAP_MS = 280;
export const DOUBLE_TAP_PX = 40;

export interface TapMark {
	at: number;
	x: number;
	y: number;
}

export function isDoubleTap(
	last: TapMark | null,
	now: number,
	x: number,
	y: number,
	windowMs = DOUBLE_TAP_MS,
	radiusPx = DOUBLE_TAP_PX
): boolean {
	if (!last) return false;
	if (now - last.at >= windowMs) return false;
	return Math.hypot(x - last.x, y - last.y) <= radiusPx;
}
