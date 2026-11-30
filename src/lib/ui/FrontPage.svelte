<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { motionTime } from './motion';
	import { headlineFor } from '../game/headlines';
	import { worstCurrency } from '../game/world-view';
	import type { WorldState } from '../game/types';

	interface Props {
		world: WorldState;
		onclose: () => void;
	}

	let { world, onclose }: Props = $props();

	const stories = $derived([...world.events].reverse().slice(0, 30));
	const hottest = $derived(
		Object.values(world.countries)
			.sort((a, b) => b.perceivedInflation - a.perceivedInflation)
			.slice(0, 8)
	);
	const worst = $derived(worstCurrency(world));
	const HEAT = [
		{ label: 'under 5%', color: '#26323d' },
		{ label: '5–15%', color: '#4a4a3d' },
		{ label: '15–100%', color: '#8a6237' },
		{ label: '100%+', color: '#c9663a' }
	];
</script>

<div
	class="paper"
	data-testid="front-page"
	role="dialog"
	aria-modal="true"
	aria-label="The Front Page"
	in:fly={{ y: 18, duration: motionTime(200) }}
	out:fade={{ duration: motionTime(140) }}
>
	<div class="masthead">
		<b>The Global Ledger</b>
		<span class="mono">Day {world.day}</span>
	</div>

	<button class="close" data-testid="front-page-close" aria-label="Close the front page" onclick={onclose}>
		✕
	</button>

	<section class="board">
		<h3>Where it is worst</h3>
		<table data-testid="hottest">
			<thead>
				<tr><th>Country</th><th>Phase</th><th>Published</th></tr>
			</thead>
			<tbody>
				{#each hottest as country (country.id)}
					<tr>
						<td>{country.id}</td>
						<td class="phase">{country.phase}</td>
						<td class="mono num">{country.perceivedInflation.toFixed(1)}%</td>
					</tr>
				{/each}
			</tbody>
		</table>
		{#if worst}
			<p class="worst" data-testid="worst-currency">
				Worst currency — <b>{worst.id}</b>, −{Math.round(worst.change * 100)}% since day 1
			</p>
		{/if}
		<div class="legend" aria-label="Heat legend">
			{#each HEAT as step (step.label)}
				<span><i style:background={step.color}></i>{step.label}</span>
			{/each}
		</div>
	</section>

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

	.board h3 {
		margin: 0 0 0.3rem;
		font-family: 'IBM Plex Mono', monospace;
		font-size: 0.55rem;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: #5c574a;
	}

	table {
		width: 100%;
		border-collapse: collapse;
		font-family: system-ui, sans-serif;
		font-size: 0.72rem;
	}

	th {
		text-align: left;
		font-weight: 600;
		color: #5c574a;
		font-size: 0.55rem;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		border-bottom: 1px solid #15140f;
		padding-bottom: 2px;
	}

	td {
		padding: 3px 0;
		border-bottom: 1px solid #ddd6c7;
	}

	.num {
		text-align: right;
	}

	.phase {
		color: #7c3b25;
		text-transform: uppercase;
		font-size: 0.58rem;
		letter-spacing: 0.06em;
	}

	.legend {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
		margin: 0.5rem 0 0.7rem;
		font-family: system-ui, sans-serif;
		font-size: 0.55rem;
		color: #5c574a;
	}

	.legend span {
		display: flex;
		align-items: center;
		gap: 3px;
	}

	.legend i {
		width: 9px;
		height: 9px;
		border-radius: 2px;
		border: 1px solid #b6ae9c;
	}

	.empty {
		font-size: 0.95rem;
		color: #5c574a;
	}
</style>
