<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { motionTime } from './motion';
	import type { Objective } from '../game/objectives';

	interface Props {
		list: Objective[];
		claimed: string[];
		onclaim: (id: string) => void;
		onclose: () => void;
	}

	let { list, claimed, onclaim, onclose }: Props = $props();
</script>

<div
	class="panel"
	data-testid="objectives"
	role="dialog"
	aria-modal="true"
	aria-label="Missions"
	in:fly={{ y: 18, duration: motionTime(200) }}
	out:fade={{ duration: motionTime(140) }}
>
	<header>
		<div>
			<p class="eyebrow">Mission</p>
			<h2>What you are here to do</h2>
		</div>
		<button data-testid="objectives-close" aria-label="Close missions" onclick={onclose}>✕</button>
	</header>

	{#each list as objective, index (objective.id)}
		{@const taken = claimed.includes(objective.id)}
		<div
			class="task stagger-in"
			style:--i={index}
			class:done={objective.done}
			data-testid={`objective-${objective.id}`}
		>
			<div class="top">
				<b>{objective.title}</b>
				<span class="mono reward">{taken ? '✓' : `+${objective.reward}`}</span>
			</div>
			<p class="hint">{objective.hint}</p>
			<div class="bar" aria-hidden="true"><i style:width="{objective.progress * 100}%"></i></div>
			{#if objective.done && !taken}
				<button class="claim" data-testid={`claim-${objective.id}`} onclick={() => onclaim(objective.id)}>
					Claim {objective.reward} insight
				</button>
			{/if}
		</div>
	{/each}

	<p class="foot">Bankrupt every country to win. These are the steps that get you there.</p>
</div>

<style>
	.panel {
		position: fixed;
		left: 0.75rem;
		right: 0.75rem;
		top: 50%;
		translate: 0 -50%;
		z-index: 44;
		max-height: 82vh;
		overflow-y: auto;
		padding: 1rem 1.1rem 1.1rem;
		border: 1px solid #2d3742;
		border-radius: 14px;
		background: rgba(17, 22, 29, 0.99);
		box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
		font-family: 'Inter', system-ui, sans-serif;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 1rem;
		margin-bottom: 0.5rem;
	}

	.eyebrow {
		margin: 0;
		font-size: 0.55rem;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--ember-soft);
	}

	h2 {
		margin: 0.15rem 0 0;
		font-size: 1rem;
	}

	header button {
		min-width: 44px;
		min-height: 44px;
		border: 0;
		background: transparent;
		color: var(--ink-dim);
		font-size: 1rem;
	}

	.task {
		padding: 0.55rem 0;
		border-top: 1px solid #1b232c;
	}

	.top {
		display: flex;
		justify-content: space-between;
		font-size: 0.8rem;
	}

	.task.done .top b {
		color: var(--credit);
	}

	.reward {
		color: var(--ember-soft);
		font-size: 0.7rem;
	}

	.hint {
		margin: 0.15rem 0 0.35rem;
		font-size: 0.62rem;
		color: #62707f;
	}

	.bar {
		height: 4px;
		border-radius: 2px;
		background: #232a33;
		overflow: hidden;
	}

	.bar i {
		transition: width var(--t-slow) var(--ease-out);
		display: block;
		height: 100%;
		background: var(--ember);
		transition: width 0.4s ease;
	}

	.claim {
		margin-top: 0.45rem;
		width: 100%;
		min-height: 44px;
		border-radius: 8px;
		border: 1px solid var(--ember);
		background: rgba(201, 102, 58, 0.16);
		color: var(--ember-soft);
		font-size: 0.7rem;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.foot {
		margin: 0.8rem 0 0;
		font-size: 0.62rem;
		line-height: 1.4;
		color: #62707f;
	}
</style>
