<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { motionTime } from './motion';
	import { EVOLUTIONS, canEvolve, describeEffect, owned } from '../game/evolutions';
	import type { WorldState } from '../game/types';

	interface Props {
		state: WorldState;
		onbuy: (id: string) => void;
		onclose: () => void;
	}

	let { state, onbuy, onclose }: Props = $props();

	const branches = [
		{ id: 'transmission', label: 'Transmission' },
		{ id: 'narrative', label: 'Narrative' },
		{ id: 'institutions', label: 'Institutions' }
	] as const;
</script>

<div
	class="overlay"
	data-testid="evolution"
	role="dialog"
	aria-modal="true"
	aria-label="Evolve"
	in:fly={{ y: 18, duration: motionTime(200) }}
	out:fade={{ duration: motionTime(140) }}
>
	<header>
		<div>
			<p class="eyebrow">Evolve</p>
			<p class="insight"><span class="mono">{state.insight}</span> insight</p>
		</div>
		<button data-testid="evolution-close" aria-label="Close evolution" onclick={onclose}>✕</button>
	</header>

	<div class="columns">
		{#each branches as branch (branch.id)}
			<section>
				<h3>{branch.label}</h3>
				{#each EVOLUTIONS.filter((e) => e.branch === branch.id) as node, index (node.id)}
					{@const has = owned(state, node.id)}
					{@const affordable = canEvolve(state, node.id)}
					<button
						class="node stagger-in"
						style:--i={index}
						data-testid={`node-${node.id}`}
						disabled={has || !affordable}
						aria-pressed={has}
						onclick={() => onbuy(node.id)}
					>
						<span class="text">
							<span class="name">{node.name}</span>
							<span class="effect">{describeEffect(node.effect)}</span>
						</span>
						<span class="cost mono" data-testid={`node-${node.id}-cost`}>
							{has ? '✓' : node.cost}
						</span>
					</button>
				{/each}
			</section>
		{/each}
	</div>
</div>

<style>
	.overlay {
		position: fixed;
		inset: 0;
		z-index: 20;
		display: flex;
		flex-direction: column;
		background: radial-gradient(ellipse at 50% 0%, #16202b 0%, #0b0f14 70%);
		padding: calc(0.5rem + env(safe-area-inset-top)) 0.75rem calc(0.75rem + env(safe-area-inset-bottom));
	}

	header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		border-bottom: 1px solid #232a33;
		padding-bottom: 0.5rem;
		margin-bottom: 0.6rem;
	}

	.eyebrow {
		margin: 0;
		font-size: 0.75rem;
		letter-spacing: 0.18em;
		text-transform: uppercase;
	}

	.insight {
		margin: 0.15rem 0 0;
		font-size: 0.7rem;
		color: var(--ink-dim);
	}

	button {
		min-width: 44px;
		min-height: 52px;
		border: 0;
		background: transparent;
		color: var(--ink-dim);
	}

	.columns {
		flex: 1;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
		min-height: 0;
	}

	section {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		overflow-y: auto;
	}

	h3 {
		margin: 0 0 0.2rem;
		font-size: 0.6rem;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--ink-dim);
	}

	.node {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.35rem;
		min-height: 52px;
		padding: 0 0.5rem;
		border: 1px solid #232a33;
		border-radius: 6px;
		background: #0e131a;
		color: var(--ink);
		font-size: 0.7rem;
		text-align: left;
	}

	.node:disabled {
		opacity: 0.4;
	}

	.node[aria-pressed='true'] {
		border-color: var(--ember);
		background: rgba(201, 102, 58, 0.14);
		opacity: 1;
	}

	.text {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
	}

	.name {
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.effect {
		font-size: 0.52rem;
		line-height: 1.25;
		color: #62707f;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.cost {
		color: var(--ember-soft);
		font-size: 0.7rem;
	}
</style>
