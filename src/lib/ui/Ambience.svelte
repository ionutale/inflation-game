<script lang="ts">
	interface Props {
		/** 0..1 — how frightened the world is. Only the vignette reads it. */
		fear: number;
	}

	let { fear }: Props = $props();

	// Fixed, varied, deterministic: seven embers spread across the width, each
	// rising on its own beat. No per-frame JavaScript, no canvas repaint.
	const EMBERS = Array.from({ length: 7 }, (_, i) => ({
		left: 8 + ((i * 37) % 84),
		size: 1.5 + (i % 3) * 0.5,
		delay: -(i * 2.7),
		duration: 13 + (i % 4) * 2.5
	}));
</script>

<div class="ambience" data-testid="ambience" aria-hidden="true" style:--fear={fear}>
	<div class="glow"></div>
	{#each EMBERS as ember, index (index)}
		<span
			class="ember"
			style:left="{ember.left}%"
			style:width="{ember.size}px"
			style:height="{ember.size}px"
			style:animation-delay="{ember.delay}s"
			style:animation-duration="{ember.duration}s"
		></span>
	{/each}
	<div class="vignette"></div>
</div>

<style>
	.ambience {
		position: fixed;
		inset: 0;
		z-index: 5;
		overflow: hidden;
		pointer-events: none;
	}

	.glow {
		position: absolute;
		left: -30%;
		bottom: -40%;
		width: 160%;
		height: 95%;
		background: radial-gradient(ellipse at 50% 60%, rgba(201, 102, 58, 0.17), transparent 62%);
		animation: drift 40s ease-in-out infinite alternate;
	}

	.ember {
		position: absolute;
		bottom: -2%;
		border-radius: 50%;
		background: var(--ember-soft);
		box-shadow: 0 0 6px rgba(240, 163, 60, 0.55);
		opacity: 0;
		animation-name: rise;
		animation-timing-function: linear;
		animation-iteration-count: infinite;
	}

	.vignette {
		position: absolute;
		inset: 0;
		background: radial-gradient(ellipse at 50% 45%, transparent 52%, rgba(201, 102, 58, 0.4) 100%);
		opacity: calc(var(--fear, 0) * 0.5);
		transition: opacity 1.4s linear;
	}

	@keyframes drift {
		to {
			transform: translate3d(5%, -4%, 0) scale(1.06);
		}
	}

	@keyframes rise {
		0% {
			opacity: 0;
			transform: translateY(0);
		}
		15% {
			opacity: 0.75;
		}
		80% {
			opacity: 0.35;
		}
		100% {
			opacity: 0;
			transform: translateY(-92vh);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.glow,
		.ember {
			animation: none;
		}
	}
</style>
