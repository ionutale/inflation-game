<script lang="ts">
	import { headlineFor } from '../game/headlines';
	import type { WorldState } from '../game/types';

	interface Props {
		world: WorldState;
		onclose: () => void;
	}

	let { world, onclose }: Props = $props();

	const stories = $derived([...world.events].reverse().slice(0, 30));
</script>

<div class="paper" data-testid="front-page" role="dialog" aria-modal="true" aria-label="The Front Page">
	<div class="masthead">
		<b>The Global Ledger</b>
		<span class="mono">Day {world.day}</span>
	</div>

	<button class="close" data-testid="front-page-close" aria-label="Close the front page" onclick={onclose}>
		✕
	</button>

	{#if stories.length === 0}
		<p class="empty">Nothing has happened yet. That is the point.</p>
	{:else}
		<ul>
			{#each stories as story (story.day + story.country + story.note)}
				<li>
					<span class="day mono">{story.day}</span>
					<span>{headlineFor(world, story)}</span>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.paper {
		position: fixed;
		inset: 0;
		z-index: 25;
		overflow-y: auto;
		padding: calc(1rem + env(safe-area-inset-top)) 1.1rem calc(1rem + env(safe-area-inset-bottom));
		background: var(--paper);
		color: #15140f;
		font-family: Georgia, 'Times New Roman', serif;
	}

	.masthead {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		border-bottom: 3px double #15140f;
		padding-bottom: 0.35rem;
		margin-bottom: 0.6rem;
		padding-right: 2.6rem;
	}

	.masthead b {
		font-size: 1.15rem;
		letter-spacing: -0.02em;
	}

	.masthead span {
		font-size: 0.7rem;
	}

	.close {
		position: absolute;
		top: calc(0.7rem + env(safe-area-inset-top));
		right: 0.6rem;
		min-width: 44px;
		min-height: 44px;
		border: 0;
		background: transparent;
		color: #15140f;
		font-size: 1rem;
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	li {
		display: flex;
		gap: 0.6rem;
		padding: 0.55rem 0;
		border-bottom: 1px solid #cfc7b6;
		font-size: 0.95rem;
		line-height: 1.25;
	}

	.day {
		color: #5c574a;
		font-size: 0.65rem;
		padding-top: 0.2rem;
		min-width: 2ch;
	}

	.empty {
		font-size: 0.95rem;
		color: #5c574a;
	}
</style>
