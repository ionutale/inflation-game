<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { motionTime } from './motion';
	interface Props {
		ondone: () => void;
	}

	let { ondone }: Props = $props();

	const steps = [
		{ title: 'Pick a country', body: 'Tap any country on the globe. Its dossier is a diagnosis, not a dashboard.' },
		{ title: 'Print', body: 'Push money. It raises inflation, which raises your income, which lets you push more.' },
		{ title: 'Hide it', body: 'Capture the statistics office. The published number falls away from the real one.' },
		{ title: 'Evolve', body: 'Thresholds pay insight. Spend it in EVOLVE: transmission, narrative, institutions.' },
		{ title: 'Bankrupt the world', body: 'Every country defaulted is the win. The world builds a new currency to stop you.' }
	];

	let index = $state(0);
	const last = $derived(index === steps.length - 1);
</script>

<div
	class="tour"
	data-testid="onboarding"
	role="dialog"
	aria-modal="true"
	aria-label="How to play"
	in:fly={{ y: 18, duration: motionTime(200) }}
	out:fade={{ duration: motionTime(140) }}
>
	<p class="count mono" data-testid="onboarding-step">{index + 1} / {steps.length}</p>
	<h2>{steps[index].title}</h2>
	<p class="body">{steps[index].body}</p>

	<div class="actions">
		<button data-testid="onboarding-skip" onclick={ondone}>Skip</button>
		<button
			class="next"
			data-testid="onboarding-next"
			onclick={() => (last ? ondone() : index++)}
		>
			{last ? 'Begin' : 'Next'}
		</button>
	</div>
</div>

<style>
	.tour {
		position: fixed;
		left: 1rem;
		right: 1rem;
		bottom: calc(1rem + env(safe-area-inset-bottom));
		z-index: 35;
		padding: 1rem 1.1rem 1.1rem;
		border: 1px solid #2d3742;
		border-radius: 14px;
		background: rgba(17, 22, 29, 0.98);
		box-shadow: 0 18px 50px rgba(0, 0, 0, 0.6);
		font-family: 'Inter', system-ui, sans-serif;
	}

	.count {
		margin: 0;
		font-size: 0.6rem;
		letter-spacing: 0.14em;
		color: var(--ember-soft);
	}

	h2 {
		margin: 0.2rem 0 0.35rem;
		font-size: 1.05rem;
	}

	.body {
		margin: 0;
		color: var(--ink-dim);
		font-size: 0.82rem;
		line-height: 1.4;
	}

	.actions {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.8rem;
	}

	button {
		flex: 1;
		min-height: 44px;
		border-radius: 8px;
		border: 1px solid #2d3742;
		background: transparent;
		color: var(--ink);
		font-size: 0.75rem;
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}

	.next {
		background: var(--ember);
		border-color: var(--ember);
		color: #120d0a;
	}
</style>
