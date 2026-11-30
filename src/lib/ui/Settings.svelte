<script lang="ts">
	import { fade, fly } from 'svelte/transition';
	import { motionTime } from './motion';
	import { DEFAULTS, saveSettings, type Settings as SettingsState } from '../settings';

	interface Props {
		settings: SettingsState;
		onchange: (next: SettingsState) => void;
		onclose: () => void;
		onrestart: () => void;
	}

	let { settings, onchange, onclose, onrestart }: Props = $props();

	function set<K extends keyof SettingsState>(key: K, value: SettingsState[K]): void {
		const next = { ...settings, [key]: value };
		saveSettings(next);
		onchange(next);
	}

	const toggles = [
		{ key: 'sound', label: 'Sound', hint: 'Presses, printing, alarms' },
		{ key: 'music', label: 'Drone', hint: 'The low bed under the map' },
		{ key: 'haptics', label: 'Haptics', hint: 'A short buzz on each action' },
		{ key: 'motion', label: 'Motion', hint: 'Animations and transitions' }
	] as const;
</script>

<div
	class="panel"
	data-testid="settings"
	role="dialog"
	aria-modal="true"
	aria-label="Settings"
	in:fly={{ y: 18, duration: motionTime(200) }}
	out:fade={{ duration: motionTime(140) }}
>
	<header>
		<h2>Settings</h2>
		<button data-testid="settings-close" aria-label="Close settings" onclick={onclose}>✕</button>
	</header>

	{#each toggles as toggle (toggle.key)}
		<label class="row">
			<span>
				<b>{toggle.label}</b>
				<small>{toggle.hint}</small>
			</span>
			<input
				type="checkbox"
				data-testid={`setting-${toggle.key}`}
				checked={settings[toggle.key]}
				onchange={(event) => set(toggle.key, event.currentTarget.checked)}
			/>
		</label>
	{/each}

	<label class="row volume">
		<span>
			<b>Volume</b>
			<small>{Math.round(settings.volume * 100)}%</small>
		</span>
		<input
			type="range"
			min="0"
			max="1"
			step="0.05"
			data-testid="setting-volume"
			value={settings.volume}
			oninput={(event) => set('volume', Number(event.currentTarget.value))}
		/>
	</label>

	<div class="actions">
		<button class="quiet" data-testid="settings-defaults" onclick={() => onchange({ ...DEFAULTS })}>
			Reset to defaults
		</button>
		<button class="danger" data-testid="settings-restart" onclick={onrestart}>Abandon run</button>
	</div>
</div>

<style>
	.panel {
		position: fixed;
		left: 0.75rem;
		right: 0.75rem;
		top: 50%;
		translate: 0 -50%;
		z-index: 46;
		padding: 1rem 1.1rem 1.1rem;
		border: 1px solid #2d3742;
		border-radius: 14px;
		background: rgba(17, 22, 29, 0.99);
		box-shadow: 0 24px 60px rgba(0, 0, 0, 0.7);
		font-family: 'Inter', system-ui, sans-serif;
	}

	header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 0.5rem;
	}

	h2 {
		margin: 0;
		font-size: 1.05rem;
	}

	header button {
		min-width: 44px;
		min-height: 44px;
		border: 0;
		background: transparent;
		color: var(--ink-dim);
		font-size: 1rem;
	}

	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-height: 48px;
		border-top: 1px solid #1b232c;
	}

	.row b {
		display: block;
		font-size: 0.8rem;
		font-weight: 600;
	}

	.row small {
		color: #62707f;
		font-size: 0.62rem;
	}

	input[type='checkbox'] {
		width: 44px;
		height: 26px;
		appearance: none;
		border-radius: 13px;
		background: #232a33;
		position: relative;
		transition: background 0.2s ease;
	}

	input[type='checkbox']::after {
		content: '';
		position: absolute;
		top: 3px;
		left: 3px;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: #62707f;
		transition: transform 0.2s ease, background 0.2s ease;
	}

	input[type='checkbox']:checked {
		background: rgba(201, 102, 58, 0.35);
	}

	input[type='checkbox']:checked::after {
		transform: translateX(18px);
		background: var(--ember-soft);
	}

	.volume input {
		width: 120px;
		accent-color: var(--ember);
	}

	input[type='range'] {
		height: 32px;
	}

	.actions {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.9rem;
	}

	.actions button {
		flex: 1;
		min-height: 44px;
		border-radius: 8px;
		font-size: 0.7rem;
		font-weight: 600;
		letter-spacing: 0.04em;
	}

	.quiet {
		border: 1px solid #2d3742;
		background: transparent;
		color: var(--ink);
	}

	.danger {
		border: 1px solid #7a3320;
		background: rgba(201, 102, 58, 0.12);
		color: var(--ember-soft);
	}
</style>
