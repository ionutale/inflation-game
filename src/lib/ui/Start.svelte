<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { motionTime } from './motion';
	import { ORIGINS, START_COUNTRIES, difficultyOf, type OriginId } from '../game/origins';
	import { createEmptyWorld } from '../game/world';

	interface Props {
		onstart: (origin: OriginId, country: string) => void;
		onresume?: () => void;
		canResume?: boolean;
	}

	let { onstart, onresume, canResume = false }: Props = $props();

	// Stars are a property of the opening world, which is the same for everyone.
	const reference = createEmptyWorld(1);
	let origin = $state<OriginId>('stimulus');
	let country = $state<string | null>(null);

	function stars(name: string): string {
		const n = difficultyOf(reference, name);
		return '★'.repeat(n) + '☆'.repeat(3 - n);
	}
</script>

<div
	class="start"
	data-testid="start"
	role="dialog"
	aria-modal="true"
	aria-label="Start a run"
	in:fly={{ y: 28, duration: motionTime(260) }}
	out:fade={{ duration: motionTime(160) }}
>
	<p class="kicker">Inflation Game</p>
	<h1>You are the money</h1>
	<p class="lede">Pick how you arrive, then pick where it starts. Nothing begins until you choose.</p>

	<section>
		<h2>Origin</h2>
		<div class="origins">
			{#each ORIGINS as option, index (option.id)}
				<button
					class="origin stagger-in"
					style:--i={index}
					data-testid={`origin-${option.id}`}
					aria-pressed={origin === option.id}
					onclick={() => (origin = option.id)}
				>
					<strong>{option.name}</strong>
					<span>{option.blurb}</span>
				</button>
			{/each}
		</div>
	</section>

	<section>
		<h2>Where it starts</h2>
		<div class="countries">
			{#each START_COUNTRIES as name, index (name)}
				<button
					class="country stagger-in"
					style:--i={index}
					data-testid={`start-${name}`}
					aria-pressed={country === name}
					onclick={() => (country = name)}
				>
					<span>{name}</span>
					<span class="stars mono" aria-label={`difficulty ${stars(name)}`}>{stars(name)}</span>
				</button>
			{/each}
		</div>
	</section>

	<div class="actions">
		{#if canResume}
			<button class="resume" data-testid="resume" onclick={() => onresume?.()}>Resume</button>
		{/if}
		<button
			class="go"
			data-testid="begin"
			disabled={!country}
			onclick={() => country && onstart(origin, country)}
		>
			Begin
		</button>
	</div>
</div>

<style>
	.start {
		position: fixed;
		inset: 0;
		z-index: 40;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		overflow-y: auto;
		padding: calc(1.5rem + env(safe-area-inset-top)) 1rem calc(1rem + env(safe-area-inset-bottom));
		background: var(--ground);
		font-family: 'Inter', system-ui, sans-serif;
	}

	.kicker {
		margin: 0;
		font-family: 'IBM Plex Mono', monospace;
		font-size: 0.65rem;
		letter-spacing: 0.3em;
		color: var(--ember-soft);
	}

	h1 {
		margin: 0;
		font-size: 1.9rem;
		line-height: 1.05;
	}

	.lede {
		margin: 0;
		color: var(--ink-dim);
		font-size: 0.85rem;
	}

	h2 {
		margin: 0.6rem 0 0.35rem;
		font-size: 0.6rem;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--ink-dim);
	}

	.origins {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.4rem;
	}

	.origin {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		min-height: 76px;
		padding: 0.5rem;
		border: 1px solid #232a33;
		border-radius: 8px;
		background: #0e131a;
		color: var(--ink);
		text-align: left;
		font-size: 0.6rem;
	}

	.origin strong {
		font-size: 0.78rem;
	}

	.origin span {
		color: var(--ink-dim);
		line-height: 1.35;
	}

	.origin[aria-pressed='true'] {
		border-color: var(--ember);
		background: rgba(201, 102, 58, 0.14);
	}

	.countries {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.4rem;
	}

	.country {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 44px;
		padding: 0 0.6rem;
		border: 1px solid #232a33;
		border-radius: 8px;
		background: #0e131a;
		color: var(--ink);
		font-size: 0.72rem;
	}

	.country[aria-pressed='true'] {
		border-color: var(--ember);
	}

	.stars {
		color: var(--ember-soft);
		font-size: 0.7rem;
	}

	.actions {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.8rem;
	}

	.resume,
	.go {
		flex: 1;
		min-height: 48px;
		border-radius: 8px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		font-size: 0.75rem;
	}

	.resume {
		border: 1px solid #2d3742;
		background: transparent;
		color: var(--ink);
	}

	.go {
		border: 1px solid var(--ember);
		background: var(--ember);
		color: #120d0a;
	}

	.go:disabled {
		opacity: 0.4;
	}
</style>
