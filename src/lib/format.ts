/** Every number that reaches the screen goes through here. */

export function percent(value: number, digits = 1): string {
	if (!Number.isFinite(value)) return '—';
	return `${value.toFixed(digits)}%`;
}

export function billions(value: number): string {
	if (!Number.isFinite(value)) return '—';
	return `$${value.toFixed(1)}B`;
}

export function duration(days: number | null): string {
	if (days === null || !Number.isFinite(days)) return '—';
	if (days <= 1) return 'a day';
	if (days < 60) return `${Math.round(days)} days`;
	if (days < 730) return `${Math.round(days / 30)} months`;
	return `${Math.round(days / 365)} years`;
}
