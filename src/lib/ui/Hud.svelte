<script lang="ts">
	import { billions, percent } from '../format';
	import { countUp } from './motion';
	import type { WorldState } from '../game/types';
	import { worldCpi } from '../game/world-view';

	interface Props {
		world: WorldState;
		income: number;
		speed: 0 | 1 | 2 | 4;
		onset: (speed: 0 | 1 | 2 | 4) => void;
		onhelp: (stat: 'cpi' | 'credibility') => void;
	}

	let { world, speed, income, onset, onhelp }: Props = $props();

	const cpi = $derived(worldCpi(world));

	const speeds = [0, 1, 2, 4] as const;
</script>

<header data-testid="hud" aria-label="World status">
	<div class="row">
		<div class="stats">
			<button class="stat" data-testid="hud-cpi-help" onclick={() => onhelp('cpi')}>
				<span class="label">CPI</span>
				{#key Math.round(cpi * 10)}
					<span class="value mono bump" data-testid="hud-cpi">{percent(cpi)}</span>
				{/key}
			</button>
			<button
				class="stat"
				data-testid="hud-credibility-help"
				onclick={() => onhelp('credibility')}
			>
				<span class="label">Credibility</span>
				{#key Math.round(world.credibility)}
					<span class="value mono bump" data-testid="hud-credibility"
						>{Math.round(world.credibility)}</span
					>
				{/key}
			</button>
			<div class="stat day">
				<span class="label">Day</span>
				<span class="value mono" data-testid="hud-day">{world.day}</span>
			</div>
		</div>

		<div class="speeds" role="group" aria-label="Speed">
			{#each speeds as option (option)}
				<button
					type="button"
					data-testid={`speed-${option}`}
					aria-pressed={speed === option}
					aria-label={option === 0 ? 'Pause' : `${option} times speed`}
					onclick={() => onset(option)}
				>
					{option === 0 ? '❚❚' : `${option}×`}
				</button>
			{/each}
		</div>
	</div>

	<div class="money" data-testid="hud-money">
		<span class="mlabel">Treasury</span>
		<b
			class="mvalue mono"
			data-testid="hud-treasury"
			use:countUp={{ value: world.money, format: billions }}
		></b>
		<span class="dot">·</span>
		<span class="mlabel">Income</span>
		<b
			class="mvalue mono credit"
			data-testid="hud-income"
			use:countUp={{ value: income, format: (n) => `+${billions(n)}/day` }}
		></b>
	</div>
</header>

<style>
	header {
		position: static;
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		padding: calc(0.35rem + env(safe-area-inset-top)) 0.6rem 0.4rem;
		/* An installed iOS app can report a zero inset; never trust it there. */
		background: rgba(13, 17, 23, 0.92);
		border-bottom: 1px solid #232a33;
		font-family: 'Inter', system-ui, sans-serif;
	}

	.stats {
		display: flex;
		gap: 0.75rem;
		align-items: baseline;
		min-width: 0;
		flex: 1;
	}

	@media (display-mode: standalone) {
		header {
			padding-top: max(2.9rem, calc(0.35rem + env(safe-area-inset-top)));
		}
	}

	.row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
	}

	.money {
		position: static;
		display: flex;
		align-items: baseline;
		gap: 0.3rem;
		white-space: nowrap;
	}

	.mlabel {
		font-size: 0.5rem;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--ink-dim);
	}

	.mvalue {
		font-size: 0.68rem;
		font-weight: 600;
		color: var(--ink);
	}

	.mvalue.credit {
		color: var(--credit);
	}

	.dot {
		color: #3d4a5a;
	}

	.stat {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		line-height: 1.1;
		min-height: 44px;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		text-align: left;
	}

	.label {
		font-size: 0.55rem;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--ink-dim);
	}

	.bump {
		display: inline-block;
		animation: bump 0.3s ease-out;
	}

	@keyframes bump {
		from {
			transform: translateY(-2px);
			color: var(--ember-soft);
		}
	}

	.value {
		font-size: 0.95rem;
		font-weight: 600;
		color: var(--ink);
	}

	.day {
		margin-left: auto;
		text-align: right;
	}

	.speeds {
		display: flex;
		gap: 2px;
		flex-shrink: 0;
	}

	button {
		min-width: 44px;
		min-height: 44px;
		border: 1px solid #2d3742;
		background: transparent;
		color: var(--ink-dim);
		font-family: 'IBM Plex Mono', monospace;
		font-size: 0.75rem;
	}

	button:first-child {
		border-radius: 6px 0 0 6px;
	}

	button:last-child {
		border-radius: 0 6px 6px 0;
	}

	button[aria-pressed='true'] {
		background: var(--ember);
		border-color: var(--ember);
		color: #120d0a;
	}
</style>
