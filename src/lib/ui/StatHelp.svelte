<script lang="ts">
	export type Stat = 'cpi' | 'credibility';

	interface Props {
		stat: Stat;
		onclose: () => void;
	}

	let { stat, onclose }: Props = $props();

	const copy = {
		cpi: {
			title: 'CPI',
			measures: 'The world’s headline inflation: every country’s **published** number, weighted by the size of its economy.',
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
</script>

<div class="help" data-testid="stat-help" role="dialog" aria-modal="true" aria-label={text.title}>
	<div class="top">
		<p class="eyebrow">Stat</p>
		<h2 data-testid="stat-help-title">{text.title}</h2>
		<button data-testid="stat-help-close" aria-label="Close explanation" onclick={onclose}>✕</button>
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
		transform: translateY(-50%);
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
