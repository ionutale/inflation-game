/** Every number that reaches the screen goes through here. */

function compact(value: number): string {
	const abs = Math.abs(value);
	if (abs >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
	if (abs >= 10_000) return `${(value / 1000).toFixed(0)}k`;
	return value.toFixed(1);
}

export function percent(value: number, digits = 1): string {
	if (!Number.isFinite(value)) return '—';
	if (Math.abs(value) >= 10_000) return `${compact(value)}%`;
	return `${value.toFixed(digits)}%`;
}

export function billions(value: number): string {
	if (!Number.isFinite(value)) return '—';
	// Values are already in billions, so a thousand billion is a trillion.
	if (Math.abs(value) >= 1000) return `$${(value / 1000).toFixed(1)}T`;
	return `$${value.toFixed(1)}B`;
}

export function duration(days: number | null): string {
	if (days === null || !Number.isFinite(days)) return '—';
	if (days <= 1) return 'a day';
	if (days < 60) return `${Math.round(days)} days`;
	if (days < 730) return `${Math.round(days / 30)} months`;
	return `${Math.round(days / 365)} years`;
}
