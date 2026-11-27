export type SheetState = 'peek' | 'half' | 'full';

const ORDER: SheetState[] = ['peek', 'half', 'full'];

/** Heights as a share of the viewport, used by the dossier. */
export const SHEET_HEIGHT: Record<SheetState, string> = {
	peek: '16%',
	half: '46%',
	full: '86%'
};

/**
 * Where the sheet goes after a drag of `dy` pixels (up is negative).
 * A tap — anything under the threshold — steps it up instead.
 */
export function nextSheet(current: SheetState, dy: number): SheetState {
	const index = ORDER.indexOf(current);
	if (Math.abs(dy) < 40) {
		return ORDER[(index + 1) % ORDER.length];
	}
	const direction = dy < 0 ? 1 : -1;
	const next = Math.min(ORDER.length - 1, Math.max(0, index + direction));
	return ORDER[next];
}
