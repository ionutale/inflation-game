<script lang="ts">
	import { headlineFor } from '../game/headlines';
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
	const headlines = $derived(
		[...world.events]
			.reverse()
			.slice(0, 3)
			.map((event) => headlineFor(world, event))
	);

	/** A compact summary the player can paste back for tuning. */
	function report(): string {
		const bankrupt = Object.values(world.countries).filter(
			(c) => c.phase === 'default' || c.phase === 'fallen'
		).length;
		const hottest = Object.values(world.countries).sort(
			(a, b) => b.trueInflation - a.trueInflation
		)[0];
		return [
			`Inflation Game — ${text.title}`,
			`day ${world.day} · credibility ${Math.round(world.credibility)} · insight left ${world.insight}`,
			`bankrupt ${bankrupt}/${Object.keys(world.countries).length} · dollarized ${Object.values(world.lost).filter(Boolean).length}`,
			`pushes ${world.stats.pushes} · captures ${world.stats.captures} · abilities ${world.stats.abilities}`,
			`evolutions: ${world.evolutions.join(', ') || 'none'}`,
			`hottest: ${hottest ? `${hottest.id} at ${Math.round(hottest.trueInflation)}%` : 'none'}`,
			`mission rewards claimed: ${world.claimed.length}`
		].join('\n');
	}

	const collapsed = $derived(
		Object.values(world.countries).filter((c) => c.phase === 'default' || c.phase === 'fallen')
			.length
	);
</script>

<div class="ending" data-testid="ending" role="dialog" aria-modal="true" aria-label={text.title}>
	<p class="kicker">Day {world.day}</p>
	<h2 data-testid="ending-title">{text.title}</h2>
	<p class="line" data-testid="ending-line">{text.line}</p>

	{#if headlines.length > 0}
		<ul class="headlines" data-testid="ending-headlines">
			{#each headlines as line, index (line)}
				<li style:--i={index}>{line}</li>
			{/each}
		</ul>
	{/if}

	<dl>
		<div style:--i="0"><dt>Countries bankrupt</dt><dd class="mono">{collapsed}</dd></div>
		<div style:--i="1"><dt>Credibility left</dt><dd class="mono">{Math.round(world.credibility)}</dd></div>
		<div style:--i="2">
			<dt>Currency abandoned</dt>
			<dd class="mono">{Object.values(world.lost).filter(Boolean).length}</dd>
		</div>
	</dl>

	<div class="actions">
		<button
			style:--i="0"
			class="report"
			data-testid="ending-report"
			onclick={() => void navigator.clipboard?.writeText(report()).catch(() => {})}
		>
			Copy run report
		</button>
		<button
			style:--i="1"
			class="share"
			data-testid="ending-share"
			onclick={() => {
				const payload = `${text.title} — ${collapsed} countries bankrupt by day ${world.day} in Inflation Game.`;
				if (navigator.share) void navigator.share({ title: text.title, text: payload }).catch(() => {});
				else void navigator.clipboard?.writeText(payload).catch(() => {});
			}}
		>
			Share the front page
		</button>
		<button style:--i="2" data-testid="ending-restart" onclick={onrestart}>Print again</button>
	</div>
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
		animation: veil 420ms var(--ease-out) both;
	}

	/* The ending lands in order: a blackout, then each line of the verdict. */
	@keyframes veil {
		from {
			background-color: #000;
		}
	}

	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
	}

	.kicker,
	h2,
	.line,
	.headlines,
	dl,
	.actions {
		animation: rise var(--t-slow) var(--ease-out) both;
	}

	.kicker {
		animation-delay: 90ms;
	}

	h2 {
		animation-delay: 150ms;
	}

	.line {
		animation-delay: 230ms;
	}

	.headlines {
		animation-delay: 310ms;
	}

	.headlines li {
		animation: rise var(--t-slow) var(--ease-out) both;
		animation-delay: calc(340ms + var(--i, 0) * 50ms);
	}

	dl {
		animation-delay: 400ms;
	}

	dl div {
		animation: rise var(--t-slow) var(--ease-out) both;
		animation-delay: calc(430ms + var(--i, 0) * 40ms);
	}

	.actions {
		animation-delay: 500ms;
	}

	.actions button {
		animation: rise var(--t-slow) var(--ease-out) both;
		animation-delay: calc(520ms + var(--i, 0) * 60ms);
	}

	@media (prefers-reduced-motion: reduce) {
		.ending,
		.ending * {
			animation: none;
		}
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

	.headlines {
		margin: 0.4rem 0 0;
		padding: 0;
		list-style: none;
		font-size: 0.85rem;
		line-height: 1.3;
	}

	.headlines li {
		padding: 0.3rem 0;
		border-top: 1px solid #cfc7b6;
	}

	.actions {
		display: flex;
		gap: 0.5rem;
		margin-top: 1rem;
	}

	.share {
		background: #15140f;
		color: var(--paper);
	}

	.report {
		border: 1px solid #15140f;
		background: transparent;
		color: #15140f;
	}

	button {
		flex: 1;
		margin-top: 0;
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
