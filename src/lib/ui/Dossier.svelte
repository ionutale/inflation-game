<script lang="ts">
	import { billions, duration, percent } from '../format';
	import type { CountryRow } from '../game/content/countries';
	import type { CountryState } from '../game/types';
	import { SHEET_HEIGHT, nextSheet, type SheetState } from './sheet';

	interface Props {
		row: CountryRow;
		country: CountryState;
		onpush: (amount: number) => boolean;
		onclose: () => void;
		/** Spendable treasury, so an unaffordable push is visibly disabled. */
		money: number;
		credibility: number;
		lost: boolean;
		sheet: SheetState;
		onSheet: (next: SheetState) => void;
		oncapture: (level: 'governor' | 'statistics' | 'auditor') => boolean;
		onability: (name: 'deniability' | 'blame' | 'reform') => boolean;
	}

	let { row, country, onpush, onclose, money, credibility, lost, sheet, onSheet, oncapture, onability }: Props =
		$props();

	const CAPTURES = [
		{ level: 'governor', label: 'Buy governor', money: 2, capture: 0.25 },
		{ level: 'statistics', label: 'Capture office', money: 4, capture: 0.4 },
		{ level: 'auditor', label: 'Prosecute auditor', money: 6, capture: 0.35 }
	] as const;

	const ABILITIES = [
		{ name: 'deniability', label: 'Deny', credibility: 8 },
		{ name: 'blame', label: 'Blame', credibility: 5 },
		{ name: 'reform', label: 'Reform', credibility: 6 }
	] as const;

	const dead = $derived(country.phase === 'default' || country.phase === 'fallen');
	// The true number is only yours to see once you have captured the statistics.
	const audited = $derived(country.capture > 0);
	const pushes = [1, 5] as const;
	let startY = 0;
	let note = $state<{ text: string; ok: boolean } | null>(null);
	let noteTimer: number | undefined;

	/**
	 * Every press answers. An accepted action confirms what it did; a refused one
	 * says why — silence is what makes a working button feel broken.
	 */
	function act(run: () => boolean, okText: string, failText: string): boolean {
		const ok = run();
		note = { text: ok ? okText : failText, ok };
		navigator.vibrate?.(ok ? 8 : 18);
		clearTimeout(noteTimer);
		noteTimer = window.setTimeout(() => (note = null), 1800);
		return ok;
	}

	function bar(value: number): string {
		return value.toFixed(2);
	}
</script>

<div
	class="dossier"
	data-testid="dossier"
	style:max-height={SHEET_HEIGHT[sheet]}
	role="dialog"
	aria-modal="true"
	tabindex="-1"
	aria-label="Country dossier"
	onkeydown={(event) => event.key === 'Escape' && onclose()}
>
	<div
		class="grab"
		data-testid="sheet-handle"
		role="button"
		tabindex="0"
		aria-label="Resize country dossier"
		onpointerdown={(event) => {
			startY = event.clientY;
		}}
		onpointerup={(event) => {
			onSheet(nextSheet(sheet, event.clientY - startY));
		}}
	></div>

	<div class="head">
		<div>
			<h2 data-testid="dossier-name">{row.name}</h2>
			<p class="phase" data-testid="dossier-phase">{country.phase}</p>
		</div>
		<button class="close" data-testid="dossier-close" aria-label="Close country dossier" onclick={onclose}>
			✕
		</button>
	</div>

	<div class="prices">
		<div class="kv">
			<span>published</span>
			{#key country.perceivedInflation}
				<b class="mono bump" data-testid="dossier-perceived"
					>{percent(country.perceivedInflation)}</b
				>
			{/key}
		</div>
		<div class="kv">
			<span>actual</span>
			{#key audited ? country.trueInflation : 'hidden'}
				<b class="mono ember bump" data-testid="dossier-true"
					>{audited ? percent(country.trueInflation) : 'not measured'}</b
				>
			{/key}
		</div>
		<div class="kv">
			<span>reserves</span>
			{#key country.reserves}
			<b class="mono bump">{country.reserves.toFixed(1)} mo</b>
		{/key}
		</div>
		<div class="kv">
			<span>treasury</span>
			<b class="mono">{billions(money)}</b>
		</div>
	</div>

	<div class="section">Institutions</div>
	<div class="kv">
		<span>central bank</span>
		<b class="mono">{bar(country.cbIndependence)}</b>
	</div>
	<div class="kv">
		<span>press</span>
		<b class="mono">{bar(country.pressFreedom)}</b>
	</div>
	<div class="kv">
		<span>corruption</span>
		<b class="mono">{bar(country.corruption)}</b>
	</div>

	<div class="collapse" data-testid="dossier-collapse">
		<span>{lost ? 'currency abandoned' : dead ? 'defaulted' : 'collapses in'}</span>
		<b class="mono">{dead ? '—' : duration(country.collapseInDays)}</b>
	</div>

	{#if note}
		<p class="toast" class:bad={!note.ok} data-testid="dossier-note" role="status">{note.text}</p>
	{/if}

	<div class="section">Institutions, for sale</div>
	<div class="actions">
		{#each CAPTURES as option (option.level)}
			<button
				class="buy"
				data-testid={`capture-${option.level}`}
				disabled={dead || lost || money < option.money || country.capture + option.capture > 1}
				onclick={() => {
					act(
						() => oncapture(option.level),
						`${option.label}: capture +${Math.round(option.capture * 100)}`,
						'Too expensive, or that institution is already yours'
					);
				}}
			>
				{option.label} ${option.money}B
			</button>
		{/each}
	</div>

	<div class="section">Abilities</div>
	<div class="actions">
		{#each ABILITIES as option (option.name)}
			<button
				class="buy"
				data-testid={`ability-${option.name}`}
				disabled={dead || lost || credibility < option.credibility}
				onclick={() => {
					act(
						() => onability(option.name),
						`${option.label} used`,
						'Not enough credibility for that'
					);
				}}
			>
				{option.label}
			</button>
		{/each}
	</div>

	<div class="actions">
		{#each pushes as amount (amount)}
			<button
				type="button"
				class="push"
				data-testid={`push-${amount}`}
				disabled={dead || lost || amount > money}
				onclick={() => {
					act(
						() => onpush(amount),
						`Printed $${amount}B into ${row.name}`,
						'The treasury cannot cover that'
					);
				}}
			>
				Push ${amount}B
			</button>
		{/each}
	</div>
</div>

<style>
	.dossier {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 9;
		padding: 0.25rem 1rem calc(0.9rem + env(safe-area-inset-bottom));
		background: rgba(15, 20, 26, 0.97);
		border-top: 1px solid #2d3742;
		border-radius: 16px 16px 0 0;
		box-shadow: 0 -12px 30px rgba(0, 0, 0, 0.55);
		font-family: 'Inter', system-ui, sans-serif;
		max-height: 62%;
		overflow-y: auto;
	}

	.grab {
		width: 36px;
		height: 4px;
		border-radius: 2px;
		background: #33404e;
		margin: 0.4rem auto 0.6rem;
	}

	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
	}

	h2 {
		margin: 0;
		font-size: 1.25rem;
		font-weight: 600;
	}

	.phase {
		margin: 0.15rem 0 0;
		font-size: 0.7rem;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--ember-soft);
	}

	.close {
		min-width: 44px;
		min-height: 44px;
		border: 0;
		background: transparent;
		color: var(--ink-dim);
		font-size: 1rem;
	}

	.prices {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0 1rem;
		margin-top: 0.35rem;
	}

	.kv {
		display: flex;
		justify-content: space-between;
		font-size: 0.8rem;
		line-height: 1.9;
		color: var(--ink-dim);
		border-bottom: 1px solid #1b232c;
	}

	.kv b {
		color: var(--ink);
		font-weight: 600;
	}

	.ember {
		color: var(--ember-soft);
	}

	.section {
		margin-top: 0.7rem;
		font-size: 0.6rem;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--ink-dim);
	}

	.collapse {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: 0.8rem;
		padding: 0.5rem 0.65rem;
		border: 1px solid #7a3320;
		border-radius: 8px;
		background: rgba(201, 102, 58, 0.1);
		font-size: 0.7rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ember-soft);
	}

	.collapse b {
		font-size: 0.9rem;
	}

	.actions {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.7rem;
	}

	.bump {
		display: inline-block;
		animation: bump 0.32s ease-out;
	}

	@keyframes bump {
		from {
			transform: translateY(-3px) scale(1.06);
			color: var(--ember-soft);
		}
	}

	.toast {
		margin: 0.7rem 0 0;
		padding: 0.4rem 0.6rem;
		border-radius: 6px;
		background: rgba(77, 155, 107, 0.16);
		border: 1px solid rgba(77, 155, 107, 0.5);
		color: var(--credit);
		font-size: 0.7rem;
		animation: pop 0.18s ease-out;
	}

	.toast.bad {
		background: rgba(201, 102, 58, 0.16);
		border-color: rgba(201, 102, 58, 0.55);
		color: var(--ember-soft);
	}

	@keyframes pop {
		from {
			transform: translateY(4px);
			opacity: 0;
		}
	}

	button:active {
		transform: scale(0.96);
	}

	.buy {
		flex: 1;
		min-height: 44px;
		border: 1px solid #2d3742;
		border-radius: 8px;
		background: transparent;
		color: var(--ink-dim);
		font-size: 0.62rem;
		letter-spacing: 0.02em;
	}

	.buy:disabled {
		opacity: 0.35;
	}

	.push {
		flex: 1;
		min-height: 44px;
		border: 1px solid #2d3742;
		border-radius: 8px;
		background: transparent;
		color: var(--ink);
		font-size: 0.8rem;
		font-weight: 600;
	}

	.push:first-child {
		background: var(--ember);
		border-color: var(--ember);
		color: #120d0a;
	}

	.push:disabled {
		opacity: 0.35;
		background: transparent;
		border-color: #2d3742;
		color: var(--ink-dim);
	}
</style>
