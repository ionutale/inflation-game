<script lang="ts">
	import type { Region } from '../game/content/countries';

	interface Props {
		name: string;
		region: Region;
		tier: 1 | 2 | 3;
		onclose: () => void;
	}

	let { name, region, tier, onclose }: Props = $props();
</script>

<aside data-testid="country-stub" aria-label="Selected country">
	<div class="head">
		<div>
			<h2 data-testid="country-name">{name}</h2>
			<p class="meta">
				<span data-testid="country-region">{region}</span>
				<span aria-hidden="true">·</span>
				<span>tier <span class="mono" data-testid="country-tier">{tier}</span></span>
			</p>
		</div>
		<button data-testid="country-close" aria-label="Close country panel" onclick={onclose}>
			✕
		</button>
	</div>
</aside>

<style>
	aside {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		min-height: 12%;
		padding: 1rem 1.25rem calc(1rem + env(safe-area-inset-bottom));
		box-sizing: border-box;
		background: rgba(15, 20, 26, 0.97);
		border-top: 1px solid #2d3742;
		border-radius: 16px 16px 0 0;
		box-shadow: 0 -12px 30px rgba(0, 0, 0, 0.55);
		font-family: 'Inter', system-ui, sans-serif;
	}

	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
	}

	h2 {
		margin: 0;
		font-size: 1.4rem;
		font-weight: 600;
		letter-spacing: 0.02em;
	}

	.meta {
		margin: 0.25rem 0 0;
		color: var(--ink-dim);
		font-size: 0.8rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	button {
		min-width: 44px;
		min-height: 44px;
		border: 0;
		border-radius: 999px;
		background: transparent;
		color: var(--ink-dim);
		font-size: 1.1rem;
		line-height: 1;
	}
</style>
