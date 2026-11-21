<script lang="ts">
	import type { Outcome, WorldState } from '../game/types';

	interface Props {
		outcome: NonNullable<Outcome>;
		world: WorldState;
		onrestart: () => void;
	}

	let { outcome, world, onrestart }: Props = $props();

	const copy = {
		win: {
			title: 'The Denomination',
			line: 'The world has no unit of account left. You are the money now.'
		},
		lose: {
			title: 'The New Money',
			line: 'They built a currency you cannot print. It took them thirty days.'
		},
		stagnant: {
			title: 'Transitory Forever',
			line: 'The world got used to you. Nobody says the word any more.'
		}
	} as const;

	const text = $derived(copy[outcome]);
	const collapsed = $derived(
		Object.values(world.countries).filter((c) => c.phase === 'default' || c.phase === 'fallen')
			.length
	);
</script>

<div class="ending" data-testid="ending" role="dialog" aria-modal="true" aria-label={text.title}>
	<p class="kicker">Day {world.day}</p>
	<h2 data-testid="ending-title">{text.title}</h2>
	<p class="line" data-testid="ending-line">{text.line}</p>

	<dl>
		<div><dt>Countries bankrupt</dt><dd class="mono">{collapsed}</dd></div>
		<div><dt>Credibility left</dt><dd class="mono">{Math.round(world.credibility)}</dd></div>
		<div><dt>Currency abandoned</dt><dd class="mono">{Object.values(world.lost).filter(Boolean).length}</dd></div>
	</dl>

	<button data-testid="ending-restart" onclick={onrestart}>Print again</button>
</div>

<style>
	.ending {
		position: fixed;
		inset: 0;
		z-index: 30;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 0.75rem;
		padding: 2rem 1.5rem;
		background: var(--paper);
		color: #15140f;
		font-family: Georgia, 'Times New Roman', serif;
	}

	.kicker {
		margin: 0;
		font-family: 'IBM Plex Mono', monospace;
		font-size: 0.7rem;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	h2 {
		margin: 0;
		font-size: 2rem;
		line-height: 1.05;
	}

	.line {
		margin: 0;
		font-size: 1rem;
		max-width: 26ch;
	}

	dl {
		margin: 0.5rem 0 0;
		display: grid;
		gap: 0.25rem;
		font-family: system-ui, sans-serif;
		font-size: 0.8rem;
	}

	dl div {
		display: flex;
		justify-content: space-between;
		border-top: 1px solid #cfc7b6;
		padding-top: 0.25rem;
	}

	dt {
		color: #5c574a;
	}

	dd {
		margin: 0;
		font-weight: 600;
	}

	button {
		margin-top: 1rem;
		min-height: 48px;
		border: 2px solid #15140f;
		background: transparent;
		color: #15140f;
		font-family: system-ui, sans-serif;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
</style>
