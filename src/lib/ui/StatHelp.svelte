<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { motionTime } from './motion';
	export type Stat = 'cpi' | 'credibility';

	import type { WorldState } from '../game/types';
	import { CPI_QUIET, CREDIBILITY_SAFE, worldCpi } from '../game/world-view';

	interface Props {
		stat: Stat;
		world: WorldState;
		onclose: () => void;
	}

	let { stat, world, onclose }: Props = $props();

	/**
	 * Each stat is judged against a line, not a percentage: CPI wants to stay
	 * under the quiet threshold, credibility wants to stay above the rate-shock
	 * threshold. The meter shows where you are relative to that line.
	 */
	const reading = $derived(
		stat === 'cpi'
			? {
					now: worldCpi(world),
					target: CPI_QUIET,
					label: 'under',
					good: worldCpi(world) < CPI_QUIET,
					// 0 at zero, 1 at three times the target and beyond.
					position: Math.min(1, worldCpi(world) / (CPI_QUIET * 3)),
					safeFrom: 1,
					safeTo: CPI_QUIET / (CPI_QUIET * 3)
				}
			: {
					now: world.credibility,
					target: CREDIBILITY_SAFE,
					label: 'above',
					good: world.credibility > CREDIBILITY_SAFE,
					position: Math.min(1, world.credibility / 100),
					safeFrom: CREDIBILITY_SAFE / 100,
					safeTo: 1
				}
	);

	const copy = {
		cpi: {
			title: 'CPI',
			measures: 'The world’s headline inflation: every country’s published number, weighted by the size of its economy.',
			matters: 'It is what the world believes is happening — not what is happening. Capture a statistics office and this falls while real prices keep climbing.',
			moves: ['Your printing, once it reaches shelves', 'Wage indexation, once contracts catch up', 'Contagion from a neighbour in crisis'],
			mission: 'Keep it looking boring while the real number climbs. A calm CPI is your cover.'
		},
		credibility: {
			title: 'Credibility',
			measures: 'How much the world still believes prices are under control. It starts at 100 and is spent, not earned.',
			matters: 'It is the world’s patience. Below 40 it raises rates everywhere; at 0 it starts signing a new currency and you lose.',
			moves: ['Falls with the worst headline anyone can see', 'Spent by deniability, blame and reform', 'Spent by every visible evolution'],
			mission: 'Spend it slowly. If it reaches zero, bankrupt a major economy within thirty days to break the Pact.'
		}
	} as const;

	const text = $derived(copy[stat]);

	function format(value: number, kind: Stat): string {
		return kind === 'cpi' ? `${value.toFixed(1)}%` : `${Math.round(value)}`;
	}
</script>

<div
	class="help"
	data-testid="stat-help"
	role="dialog"
	aria-modal="true"
	aria-label={text.title}
	in:fly={{ y: 18, duration: motionTime(200) }}
	out:fade={{ duration: motionTime(140) }}
>
	<div class="top">
		<p class="eyebrow">Stat</p>
		<h2 data-testid="stat-help-title">{text.title}</h2>
		<button data-testid="stat-help-close" aria-label="Close explanation" onclick={onclose}>✕</button>
	</div>

	<div class="gauge stagger-in" style:--i="0" data-testid="stat-help-gauge">
		<div class="numbers stagger-in" style:--i="1">
			<div>
				<p class="label">Now</p>
				<p class="now mono" data-testid="stat-help-now">{format(reading.now, stat)}</p>
			</div>
			<div class="target">
				<p class="label">Target</p>
				<p class="want mono" data-testid="stat-help-target"
					>{reading.label} {format(reading.target, stat)}</p
				>
			</div>
		</div>
		<div class="meter">
			<span
				class="safe"
				style:left="{Math.min(reading.safeFrom, reading.safeTo) * 100}%"
				style:width="{Math.abs(reading.safeTo - reading.safeFrom) * 100}%"
			></span>
			<span class="marker" style:left="{reading.position * 100}%"></span>
		</div>
		<p
		class="verdict stagger-in"
		style:--i="2"
		class:good={reading.good}
		data-testid="stat-help-verdict"
	>
			{reading.good ? 'Inside the safe band.' : 'Outside the safe band — this is where the world starts reacting.'}
		</p>
	</div>

	<p class="measures">{text.measures}</p>
	<p class="matters">{text.matters}</p>

	<h3>What moves it</h3>
	<ul>
		{#each text.moves as line (line)}
			<li>{line}</li>
		{/each}
	</ul>

	<div class="mission">
		<p class="label">Your job</p>
		<p data-testid="stat-help-mission">{text.mission}</p>
	</div>
</div>

<style>
	.help {
		position: fixed;
		left: 0.75rem;
		right: 0.75rem;
		top: 50%;
		translate: 0 -50%;
		z-index: 45;
		padding: 1rem 1.1rem 1.1rem;
		border: 1px solid #2d3742;
		border-radius: 14px;
		background: rgba(17, 22, 29, 0.99);
		box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
		font-family: 'Inter', system-ui, sans-serif;
	}

	.top {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
	}

	.eyebrow {
		margin: 0;
		font-size: 0.6rem;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--ink-dim);
	}

	h2 {
		margin: 0;
		font-size: 1.15rem;
	}

	.top button {
		margin-left: auto;
		min-width: 44px;
		min-height: 44px;
		border: 0;
		background: transparent;
		color: var(--ink-dim);
		font-size: 1rem;
	}

	.gauge {
		margin-top: 0.6rem;
	}

	.numbers {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 1rem;
	}

	.numbers .label {
		margin: 0;
		font-size: 0.55rem;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--ink-dim);
	}

	.now {
		margin: 0.1rem 0 0;
		font-size: 1.4rem;
		font-weight: 600;
		color: var(--ink);
	}

	.want {
		margin: 0.1rem 0 0;
		font-size: 0.95rem;
		color: var(--credit);
	}

	.target {
		text-align: right;
	}

	.meter {
		position: relative;
		height: 8px;
		margin-top: 0.45rem;
		border-radius: 4px;
		background: #232a33;
		overflow: hidden;
	}

	.safe {
		position: absolute;
		top: 0;
		bottom: 0;
		background: rgba(77, 155, 107, 0.35);
	}

	.marker {
		position: absolute;
		top: -2px;
		width: 3px;
		height: 12px;
		border-radius: 2px;
		background: var(--ember-soft);
		transform: translateX(-1.5px);
		transition: left var(--t-slow) var(--ease-out);
	}

	.verdict {
		margin: 0.35rem 0 0;
		font-size: 0.68rem;
		color: var(--ember-soft);
	}

	.verdict.good {
		color: var(--credit);
	}

	.measures,
	.matters {
		margin: 0.5rem 0 0;
		font-size: 0.82rem;
		line-height: 1.45;
		color: var(--ink);
	}

	.matters {
		color: var(--ink-dim);
	}

	h3 {
		margin: 0.8rem 0 0.3rem;
		font-size: 0.6rem;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--ink-dim);
	}

	ul {
		margin: 0;
		padding-left: 1.1rem;
		font-size: 0.78rem;
		line-height: 1.5;
		color: var(--ink-dim);
	}

	.mission {
		margin-top: 0.9rem;
		padding: 0.6rem 0.7rem;
		border: 1px solid #7a3320;
		border-radius: 8px;
		background: rgba(201, 102, 58, 0.1);
	}

	.mission p {
		margin: 0;
		font-size: 0.82rem;
		line-height: 1.45;
		color: var(--ember-soft);
	}

	.mission .label {
		margin-bottom: 0.2rem;
		font-size: 0.55rem;
		letter-spacing: 0.16em;
		text-transform: uppercase;
	}
</style>
