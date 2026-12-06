<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { billions, duration, percent } from '../format';
	import type { CountryRow } from '../game/content/countries';
	import type { CountryState } from '../game/types';
	import { phaseProgress } from '../game/phases';
	import { premiumOf } from '../game/fx';
	import { interestBurden } from '../game/macro';
	import { sfx } from '../audio/sound';
	import { buzz } from '../haptics';
	import { countUp, motionTime } from './motion';

	interface Props {
		row: CountryRow;
		country: CountryState;
		onpush: (amount: number) => boolean;
		onclose: () => void;
		/** Global actions stay reachable from the full view. */
		onevolve: () => void;
		/** Spendable treasury, net of pushes already queued. */
		money: number;
		/** Billions the treasury gains each day at the current state. */
		income: number;
		credibility: number;
		lost: boolean;
		oncapture: (level: 'governor' | 'statistics' | 'auditor') => boolean;
		onability: (name: 'deniability' | 'blame' | 'reform') => boolean;
	}

	let {
		row,
		country,
		onpush,
		onclose,
		onevolve,
		money,
		income,
		credibility,
		lost,
		oncapture,
		onability
	}: Props = $props();

	const CAPTURES = [
		{ level: 'governor', label: 'Bribe the governor', money: 2, capture: 0.25, effect: 'Buys silence in the cabinet' },
		{ level: 'statistics', label: 'Capture the office', money: 4, capture: 0.4, effect: 'The published number stops matching reality' },
		{ level: 'auditor', label: 'Prosecute the auditor', money: 6, capture: 0.35, effect: 'Nobody checks the books again' }
	] as const;

	const ABILITIES = [
		{ name: 'deniability', label: 'Deny', credibility: 8, effect: 'Freezes the published number for 30 days' },
		{ name: 'blame', label: 'Blame', credibility: 5, effect: 'Drops unrest here, raises it next door' },
		{ name: 'reform', label: 'Reform', credibility: 6, effect: 'True inflation −20%. You keep the money.' }
	] as const;

	const dead = $derived(country.phase === 'default' || country.phase === 'fallen');
	const noCurrency = $derived(country.fxRegime === 'dollarized');

	/** The whole road, so the player can see where this country is and what is next. */
	const LADDER = [
		{ phase: 'calm', note: 'prices behave' },
		{ phase: 'warming', note: 'wages start chasing' },
		{ phase: 'acute', note: 'indexation sets in' },
		{ phase: 'run', note: 'capital flees' },
		{ phase: 'default', note: 'it cannot pay' },
		{ phase: 'fallen', note: 'currency abandoned' }
	] as const;

	const rung = $derived(Math.max(0, LADDER.findIndex((step) => step.phase === country.phase)));
	const progress = $derived(phaseProgress(country));
	/** How much of the currency is gone since day 1. `fx` rises as it weakens. */
	const fxChange = $derived(Math.round((1 - 100 / Math.max(1, country.fx)) * 100));
	const premium = $derived(Math.round(premiumOf(country) * 100));
	const dollarization = $derived(Math.round(country.dollarization * 100));
	const realRate = $derived(Math.round(country.policyRate - country.expectedInflation));
	const interest = $derived(interestBurden(country).toFixed(1));
	const gap = $derived(Math.round(country.outputGap));
	const outputText = $derived(
		gap > 0
			? `Output +${gap}% above potential`
			: gap < 0
				? `Output −${Math.abs(gap)}% below potential`
				: 'Output at potential'
	);

	/** How much of the truth the world is not being told. */
	const hidden = $derived(
		country.trueInflation > 0.01
			? Math.max(0, Math.min(1, 1 - country.perceivedInflation / country.trueInflation))
			: 0
	);

	function word(value: number, levels: [string, string, string, string]): string {
		if (value < 0.3) return levels[0];
		if (value < 0.55) return levels[1];
		if (value < 0.75) return levels[2];
		return levels[3];
	}

	function tone(value: number): 'good' | 'warn' | 'bad' {
		return value < 0.35 ? 'bad' : value < 0.6 ? 'warn' : 'good';
	}

	const stakes = $derived([
		Math.max(1, Math.round(country.gdpWeight * 1000 * 0.01)),
		Math.max(2, Math.round(country.gdpWeight * 1000 * 0.05))
	]);

	const institutions = $derived([
		{
			label: 'Central bank',
			value: country.cbIndependence,
			word: word(country.cbIndependence, ['captured', 'weak', 'steady', 'strong']),
			tone: tone(country.cbIndependence),
			hint: 'How hard it fights back. Low means the spiral wins.'
		},
		{
			label: 'Press',
			value: country.pressFreedom,
			word: word(country.pressFreedom, ['muted', 'constrained', 'open', 'free']),
			tone: tone(country.pressFreedom),
			hint: 'High makes your concealment less effective.'
		},
		{
			label: 'Unrest',
			value: country.unrest,
			word: word(country.unrest, ['quiet', 'restless', 'protesting', 'rioting']),
			tone: (country.unrest < 0.35 ? 'good' : country.unrest < 0.6 ? 'warn' : 'bad') as
				| 'good'
				| 'warn'
				| 'bad',
			hint: 'Past 70% the streets start undoing your capture.'
		},
		{
			label: 'Corruption',
			value: country.corruption,
			word: word(country.corruption, ['clean', 'padded', 'rotten', 'owned']),
			tone: tone(1 - country.corruption) === 'good' ? 'bad' : 'warn',
			hint: 'Displayed only — it does not change the model yet.'
		}
	]);

	let root: HTMLDivElement | null = null;
	let note = $state<{ text: string; ok: boolean } | null>(null);
	let flashId = $state<string | null>(null);
	let noteTimer: number | undefined;

	/**
	 * Every press answers. An accepted action confirms what it did; a refused one
	 * says why — silence is what makes a working button feel broken.
	 */
	// A new country starts at the top of its dossier, not where the last one was left.
	$effect(() => {
		row.name;
		if (root) root.scrollTop = 0;
	});

	function act(
		run: () => boolean,
		okText: string,
		failText: string,
		id: string,
		okVoice: 'confirm' | 'print' = 'confirm'
	): boolean {
		const ok = run();
		note = { text: ok ? okText : failText, ok };
		flashId = id;
		sfx(ok ? okVoice : 'refuse');
		buzz(ok ? 12 : 24);
		clearTimeout(noteTimer);
		noteTimer = window.setTimeout(() => {
			note = null;
			flashId = null;
		}, 1600);
		return ok;
	}
</script>

<div
	bind:this={root}
	class="dossier"
	data-testid="dossier"
	role="dialog"
	tabindex="-1"
	aria-modal="true"
	aria-label="Country dossier"
	in:fly={{ y: 90, duration: motionTime(240) }}
	out:fly={{ y: 90, duration: motionTime(170) }}
	onkeydown={(event) => event.key === 'Escape' && onclose()}
>
	<header class="head">
		<div>
			<h2 data-testid="dossier-name">{row.name}</h2>
			<p class="phase" data-testid="dossier-phase">{lost ? 'currency abandoned' : country.phase}</p>
		</div>
		<div class="head-actions">
			<button class="evolve" data-testid="dossier-evolve" onclick={onevolve}>EVOLVE</button>
			<button class="close" data-testid="dossier-close" aria-label="Close country dossier" onclick={onclose}>
				✕
			</button>
		</div>
	</header>

	{#if note}
		<p class="toast" class:bad={!note.ok} data-testid="dossier-note" role="status">{note.text}</p>
	{/if}

	<div class="body">
	<!-- Where this country is on the only road it can travel. -->
	<div class="phase" data-testid="phase-ladder" aria-label="Country phase">
		<div class="track" aria-hidden="true">
			<div class="fill" style:width="{progress.overall * 100}%"></div>
			{#each LADDER as step, index (step.phase)}
				<span class="tick" style:left="{(index / (LADDER.length - 1)) * 100}%"></span>
			{/each}
			<span class="knob" class:gone={lost} style:left="{progress.overall * 100}%"></span>
		</div>
		<ol>
			{#each LADDER as step, index (step.phase)}
				<li
					class:passed={index < rung}
					class:now={index === rung && !lost}
					class:gone={lost && index === rung}
					data-testid={`phase-${step.phase}`}
					aria-current={index === rung ? 'step' : undefined}
				>
					{step.phase}
				</li>
			{/each}
		</ol>
	</div>
	<p class="ladder-note" data-testid="phase-next">
		{#if lost}
			This currency is gone. It cannot be inflated again.
		{:else if rung >= LADDER.length - 1}
			Nothing left to take. It has already fallen.
		{:else}
			Next: <b>{LADDER[rung + 1].phase}</b> — {LADDER[rung + 1].note}.
		{/if}
	</p>

	<!-- The two inflation numbers, side by side, with the lie between them. -->
	<section class="truth">
		<div class="pair">
			<div>
				<p class="label">The world sees</p>
				<p
					class="big mono"
					data-testid="dossier-perceived"
					use:countUp={{ value: country.perceivedInflation, format: percent }}
				></p>
			</div>
			<div class="right">
				<p class="label">Really happening</p>
				<p
					class="big mono ember"
					data-testid="dossier-true"
					use:countUp={{ value: country.trueInflation, format: percent }}
				></p>
			</div>
		</div>
		<div class="gap">
			<div class="cover" aria-hidden="true"><i style:width="{hidden * 100}%"></i></div>
			<p class="gap-line" data-testid="dossier-hidden">
				{#if hidden > 0.02}
					{Math.round(hidden * 100)}% of the truth is hidden
				{:else}
					Nothing hidden — everything you do is visible
				{/if}
			</p>
		</div>
	</section>

	<!-- Money: where it is and where it comes from. -->
	<section class="money">
		<div class="kv">
			<span>Your treasury</span>
			<b class="mono" data-testid="dossier-treasury" use:countUp={{ value: money, format: billions }}></b>
		</div>
		<div class="kv">
			<span>Income</span>
			<b
			class="mono credit"
			data-testid="dossier-income"
			use:countUp={{ value: income, format: (n) => `+${billions(n)}/day` }}
		></b>
		</div>
		<p class="hint">Your money comes from countries that are already inflating. Print into one and it pays you back.</p>
	</section>

	<section>
		<h3>Institutions</h3>
		{#each institutions as item, index (item.label)}
			<div
				class="inst stagger-in"
				style:--i={index}
				data-testid={`inst-${item.label.toLowerCase().replace(' ', '-')}`}
			>
				<div class="inst-top">
					<span>{item.label}</span>
					<span class="verdict {item.tone}">{item.word}</span>
				</div>
				<div class="bar" aria-hidden="true">
					<i class={item.tone} style:width="{Math.round(item.value * 100)}%"></i>
				</div>
				<p class="hint">{item.hint}</p>
			</div>
		{/each}
	</section>

	<section class="currency">
		<h3>Currency <span class="regime" data-testid="dossier-regime">{country.fxRegime}</span></h3>
		<p class="fx-line" data-testid="dossier-currency">
			<b class="mono" data-testid="dossier-fx">
				{fxChange > 0 ? '−' : ''}{Math.abs(fxChange)}% since day 1
			</b>
		</p>
		{#if premium > 2}
			<p class="hint" data-testid="dossier-premium">
				Official {Math.round(country.officialFx)} · Parallel +{premium}%
			</p>
		{/if}
		{#if dollarization > 1}
			<p class="hint" data-testid="dossier-dollarization">
				{dollarization}% of the economy is priced in foreign money
			</p>
		{/if}
	</section>

	<section class="money">
		<h3>Money</h3>
		<p class="fx-line" data-testid="dossier-money">
			<span data-testid="dossier-expected">Expected <b class="mono">{Math.round(country.expectedInflation)}%</b></span>
			<span aria-hidden="true"> · </span>
			<span data-testid="dossier-policy">Policy <b class="mono">{Math.round(country.policyRate)}%</b></span>
			<span class="real" data-testid="dossier-real">
				(real {realRate < 0 ? '−' : ''}{Math.abs(realRate)}%)
			</span>
			{#if country.cbIndependence <= 0.35}
				<span class="regime captured" data-testid="dossier-captured">captured bank</span>
			{/if}
		</p>
		<p class="hint">
			Debt <b class="mono" data-testid="dossier-debt">{Math.round(country.debtToGdp)}%</b> of GDP ·
			Interest <b class="mono" data-testid="dossier-interest">{interest}%</b> of GDP
		</p>
	</section>

	<section class="jobs">
		<h3>Jobs</h3>
		<p class="fx-line" data-testid="dossier-jobs">
			<span data-testid="dossier-unemployment"
				>Unemployment <b class="mono">{Math.round(country.unemployment)}%</b></span
			>
			<span aria-hidden="true"> · </span>
			<span data-testid="dossier-output">{outputText}</span>
		</p>
	</section>

	<section class="collapse" class:lost>
		<span>{lost ? 'No currency left' : dead ? 'Already gone' : 'Collapses in'}</span>
		<b class="mono" data-testid="dossier-collapse">{dead || lost ? '—' : duration(country.collapseInDays)}</b>
	</section>

	<section>
		<h3>Buy influence</h3>
		<div class="capture-meter">
			<div class="bar" aria-hidden="true">
				<i class="good" style:width="{Math.round(country.capture * 100)}%"></i>
			</div>
			<p class="hint" data-testid="dossier-capture">
				{Math.round(country.capture * 100)}% captured — every point hides more of the truth from the world.
			</p>
		</div>
		<div class="grid">
			{#each CAPTURES as option (option.level)}
				<button
					class="buy"
					data-testid={`capture-${option.level}`}
					disabled={dead || lost || country.capture + option.capture > 1}
					class:short={money < option.money}
					class:flash={flashId === `capture-${option.level}` && note?.ok !== false}
					class:refused={flashId === `capture-${option.level}` && note?.ok === false}
					onclick={() => {
						act(
							() => oncapture(option.level),
							`${option.label}: +${Math.round(option.capture * 100)}% captured`,
							'Not affordable, or that institution is already yours',
							`capture-${option.level}`
						);
					}}
				>
					<span class="buy-label">{option.label}</span>
					<span class="buy-effect">+{Math.round(option.capture * 100)}% cover · {billions(option.money)}</span>
					<span class="buy-why">{option.effect}</span>
				</button>
			{/each}
		</div>
	</section>

	<section>
		<h3>Abilities</h3>
		<div class="grid">
			{#each ABILITIES as option (option.name)}
				<button
					class="buy"
					data-testid={`ability-${option.name}`}
					disabled={dead || lost}
					class:short={credibility < option.credibility}
					class:flash={flashId === `ability-${option.name}` && note?.ok !== false}
					class:refused={flashId === `ability-${option.name}` && note?.ok === false}
					onclick={() => {
						act(
							() => onability(option.name),
							`${option.label}: ${option.effect}`,
							'Not enough credibility for that',
							`ability-${option.name}`
						);
					}}
				>
					<span class="buy-label">{option.label}</span>
					<span class="buy-effect">−{option.credibility} credibility</span>
					<span class="buy-why">{option.effect}</span>
				</button>
			{/each}
		</div>
	</section>

	</div>

	<div class="footer">
		{#if noCurrency}
			<p class="hint pushes-hint" data-testid="dossier-push-hint">
				This economy has no currency of its own — your money has nothing to inflate.
			</p>
		{:else}
			<p class="hint pushes-hint" data-testid="dossier-push-hint">
				Bigger economies need bigger pushes — the stake is sized to the country.
			</p>
		{/if}
	<div class="grid pushes">
		{#each stakes as amount, index (amount)}
			<button
				class="push"
				data-testid={index === 0 ? 'push-small' : 'push-big'}
				disabled={dead || lost || noCurrency}
				class:short={amount > money}
				class:flash={flashId === `push-${amount}` && note?.ok !== false}
				class:refused={flashId === `push-${amount}` && note?.ok === false}
				onclick={() => {
					act(
						() => onpush(amount),
						`Printed $${amount}B into ${row.name}`,
						'Not affordable, or this economy is still absorbing the last round',
						`push-${amount}`,
						'print'
					);
				}}
			>
				Push ${amount}B
			</button>
		{/each}
	</div>
	</div>
</div>

<style>
	.dossier {
		position: fixed;
		inset: 0;
		z-index: 18;
		display: flex;
		flex-direction: column;
		background: #0f141a;
		font-family: 'Inter', system-ui, sans-serif;
		overflow: hidden;
	}

	.head {
		padding: calc(0.9rem + env(safe-area-inset-top)) 1rem 0.5rem;
		border-bottom: 1px solid #1b232c;
	}

	.body {
		flex: 1;
		overflow-y: auto;
		padding: 0.6rem 1rem 1rem;
	}

	.footer {
		flex-shrink: 0;
		padding: 0.6rem 1rem calc(0.7rem + env(safe-area-inset-bottom));
		border-top: 1px solid #1b232c;
		background: #0d1218;
	}

	.head {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
	}

	h2 {
		margin: 0;
		font-size: 1.2rem;
		font-weight: 600;
		line-height: 1.15;
	}

	.phase {
		margin: 0.15rem 0 0;
		font-size: 0.65rem;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--ember-soft);
	}

	.regime {
		margin-left: 0.35rem;
		padding: 0.05rem 0.4rem;
		border: 1px solid #2d3742;
		border-radius: 999px;
		font-size: 0.55rem;
		letter-spacing: 0.08em;
		color: var(--ink-dim);
		text-transform: uppercase;
	}

	.fx-line {
		margin: 0.2rem 0 0;
	}

	.fx-line b {
		font-size: 1.05rem;
		color: var(--ember-soft);
	}

	.jobs .fx-line {
		font-size: 0.72rem;
		color: var(--ink-dim);
	}

	.jobs .fx-line b {
		font-size: 0.78rem;
	}

	.money .fx-line {
		font-size: 0.72rem;
		color: var(--ink-dim);
	}

	.money .fx-line b {
		font-size: 0.78rem;
	}

	.real {
		margin-left: 0.15rem;
		color: var(--ink-dim);
	}

	.captured {
		border-color: var(--ember);
		color: var(--ember-soft);
	}

	.head-actions {
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}

	.evolve {
		min-height: 44px;
		padding: 0 0.7rem;
		border: 1px solid var(--ember);
		border-radius: 8px;
		background: rgba(201, 102, 58, 0.14);
		color: var(--ember-soft);
		font-family: 'IBM Plex Mono', monospace;
		font-size: 0.62rem;
		letter-spacing: 0.1em;
	}

	.close {
		min-width: 44px;
		min-height: 44px;
		border: 0;
		background: transparent;
		color: var(--ink-dim);
		font-size: 1rem;
	}

	.label {
		margin: 0;
		font-size: 0.55rem;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--ink-dim);
	}

	.phase {
		margin: 0.6rem 0 0;
	}

	.track {
		position: relative;
		height: 8px;
		border-radius: 4px;
		background: #232a33;
	}

	.fill {
		position: absolute;
		inset: 0 auto 0 0;
		border-radius: 4px;
		background: linear-gradient(90deg, #7a3320, var(--ember));
		transition: width var(--t-slow) var(--ease-out);
	}

	.tick {
		position: absolute;
		top: -3px;
		width: 1px;
		height: 14px;
		background: #0d1117;
		transform: translateX(-0.5px);
	}

	.knob {
		position: absolute;
		top: 50%;
		width: 12px;
		height: 12px;
		border-radius: 50%;
		background: var(--ember-soft);
		border: 2px solid #0d1117;
		transform: translate(-50%, -50%);
		transition: left 0.5s ease;
	}

	.knob.gone {
		background: #8e8e93;
	}

	ol {
		display: flex;
		justify-content: space-between;
		margin: 0.35rem 0 0;
		padding: 0;
		list-style: none;
	}

	li {
		font-family: 'IBM Plex Mono', monospace;
		font-size: 0.44rem;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: #4b5763;
		white-space: nowrap;
	}

	li.passed {
		color: #8a5a44;
	}

	li.now {
		color: var(--ember-soft);
	}

	li.gone {
		color: #8e8e93;
	}

	.ladder-note {
		margin: 0.3rem 0 0;
		font-size: 0.62rem;
		color: var(--ink-dim);
	}

	.ladder-note b {
		color: var(--ember-soft);
		font-weight: 600;
	}

	.truth {
		margin-top: 0.5rem;
	}

	.pair {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
	}

	.right {
		text-align: right;
	}

	.big {
		margin: 0.1rem 0 0;
		font-size: 1.35rem;
		font-weight: 600;
	}

	.ember {
		color: var(--ember-soft);
	}

	.credit {
		color: var(--credit);
	}

	.gap {
		margin-top: 0.4rem;
	}

	.cover {
		height: 6px;
		border-radius: 3px;
		background: #232a33;
		overflow: hidden;
	}

	.cover i {
		display: block;
		height: 100%;
		background: linear-gradient(90deg, var(--ember), var(--ember-soft));
		transition: width var(--t-slow) var(--ease-out);
	}

	.gap-line {
		margin: 0.25rem 0 0;
		font-size: 0.66rem;
		color: var(--ink-dim);
	}

	.money {
		margin-top: 0.7rem;
		padding-top: 0.5rem;
		border-top: 1px solid #1b232c;
	}

	.kv {
		display: flex;
		justify-content: space-between;
		font-size: 0.78rem;
		line-height: 1.9;
		color: var(--ink-dim);
	}

	.kv b {
		color: var(--ink);
	}

	.hint {
		margin: 0.2rem 0 0;
		font-size: 0.6rem;
		line-height: 1.4;
		color: #62707f;
	}

	h3 {
		margin: 0.85rem 0 0.35rem;
		font-size: 0.6rem;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--ink-dim);
	}

	.inst {
		margin-bottom: 0.45rem;
	}

	.inst-top {
		display: flex;
		justify-content: space-between;
		font-size: 0.72rem;
		color: var(--ink);
	}

	.verdict {
		font-size: 0.62rem;
		letter-spacing: 0.1em;
		text-transform: uppercase;
	}

	.verdict.good {
		color: var(--credit);
	}

	.verdict.warn {
		color: var(--ember-soft);
	}

	.verdict.bad {
		color: #d9603b;
	}

	.bar {
		height: 5px;
		margin-top: 0.25rem;
		border-radius: 3px;
		background: #232a33;
		overflow: hidden;
	}

	.bar i {
		display: block;
		height: 100%;
		transition: width var(--t-slow) var(--ease-out);
	}

	.bar i.good {
		background: var(--credit);
	}

	.bar i.warn {
		background: var(--ember-soft);
	}

	.bar i.bad {
		background: #d9603b;
	}

	.collapse {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: 0.7rem;
		padding: 0.5rem 0.65rem;
		border: 1px solid #7a3320;
		border-radius: 8px;
		background: rgba(201, 102, 58, 0.1);
		font-size: 0.68rem;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--ember-soft);
	}

	.collapse b {
		font-size: 0.9rem;
	}

	.capture-meter .bar {
		margin-bottom: 0.15rem;
	}

	.grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.4rem;
		margin-top: 0.4rem;
	}

	.buy {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.15rem;
		min-height: 64px;
		padding: 0.45rem 0.5rem;
		border: 1px solid #2d3742;
		border-radius: 8px;
		background: #0e131a;
		color: var(--ink);
		text-align: left;
		transition: transform 0.12s ease, border-color 0.2s ease;
	}

	.buy:active,
	.push:active {
		transform: scale(0.95);
	}

	/* The pressed control itself answers, not just a message elsewhere. */
	.flash {
		animation: flash 0.45s ease-out;
	}

	@keyframes flash {
		0% {
			background-color: rgba(201, 102, 58, 0.55);
			border-color: var(--ember-soft);
			transform: scale(0.96);
		}
		100% {
			transform: scale(1);
		}
	}

	.buy:disabled {
		opacity: 0.38;
	}

	/* Affordable-looking but short of funds: still answers when pressed. */
	.short {
		border-color: #4a3428;
		opacity: 0.6;
	}

	.buy-label {
		font-size: 0.66rem;
		font-weight: 600;
		line-height: 1.2;
	}

	.buy-effect {
		font-family: 'IBM Plex Mono', monospace;
		font-size: 0.56rem;
		color: var(--ember-soft);
	}

	.buy-why {
		font-size: 0.55rem;
		line-height: 1.25;
		color: #62707f;
	}

	.pushes {
		grid-template-columns: 1fr 1fr;
		margin-top: 0.35rem;
	}

	.pushes-hint {
		margin-top: 0.6rem;
	}

	.push {
		min-height: 48px;
		border-radius: 8px;
		border: 1px solid var(--ember);
		background: var(--ember);
		color: #120d0a;
		font-weight: 700;
		font-size: 0.8rem;
		letter-spacing: 0.04em;
	}

	.push:nth-child(2) {
		background: transparent;
		color: var(--ember-soft);
	}

	.push:disabled {
		opacity: 0.35;
	}

	.toast {
		position: static;
		margin: 0.5rem 1rem 0;
		padding: 0.4rem 0.6rem;
		border-radius: 6px;
		background: #122419;
		border: 1px solid rgba(77, 155, 107, 0.65);
		box-shadow: 0 8px 20px rgba(0, 0, 0, 0.55);
		color: #8fd3aa;
		font-size: 0.68rem;
		animation: pop 0.18s ease-out;
	}

	.toast.bad {
		background: #2a1a13;
		border-color: rgba(201, 102, 58, 0.7);
		color: var(--ember-soft);
	}

	@keyframes pop {
		from {
			transform: translateY(4px);
			opacity: 0;
		}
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
</style>
