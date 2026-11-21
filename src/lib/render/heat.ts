export type Heat = 0 | 1 | 2 | 3;

const FILLS: Record<Heat, string> = {
	0: '#26323d',
	1: '#4a4a3d',
	2: '#8a6237',
	3: '#c9663a',
};

const EDGES: Record<Heat, string> = {
	0: '#0d1117',
	1: '#1b2430',
	2: '#3a2a22',
	3: '#f6c9a8',
};

/**
 * Published inflation, not the truth: the map shows what the world believes.
 * That distinction is the game, so it is written here rather than in a caller.
 */
export function heatFor(inflation: number): Heat {
	if (!Number.isFinite(inflation) || inflation < 5) return 0;
	if (inflation < 15) return 1;
	if (inflation < 100) return 2;
	return 3;
}

export function heatColor(heat: Heat): string {
	return FILLS[heat];
}

export function heatEdge(heat: Heat): string {
	return EDGES[heat];
}
