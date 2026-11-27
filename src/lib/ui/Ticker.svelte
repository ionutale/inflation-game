<script lang="ts">
	interface Props {
		line: string;
	}

	let { line }: Props = $props();
</script>

<p class="ticker" data-testid="ticker">
	<span class="dot" aria-hidden="true"></span>
	{line}
</p>

<style>
	.ticker {
		position: fixed;
		left: 0.75rem;
		bottom: calc(0.7rem + env(safe-area-inset-bottom));
		z-index: 8;
		margin: 0;
		max-width: 62%;
		display: flex;
		gap: 0.4rem;
		align-items: baseline;
		color: var(--ink-dim);
		font-family: 'IBM Plex Mono', monospace;
		font-size: 0.6rem;
		line-height: 1.35;
		letter-spacing: 0.02em;
	}

	.dot {
		width: 5px;
		height: 5px;
		border-radius: 50%;
		background: var(--ember);
		flex-shrink: 0;
	}
</style>
