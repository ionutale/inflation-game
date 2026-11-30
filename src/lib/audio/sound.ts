import { loadSettings, type Settings } from '../settings';
import { createEngine, type Engine, type Voice } from './synth';

/**
 * The game's audio surface. All sound is synthesised at runtime, so the app
 * ships no audio files. Everything is a no-op where the API is missing (jsdom,
 * old browsers), because silence must never break play.
 */

let context: AudioContext | null = null;
let engine: Engine | null = null;
let settings: Settings = loadSettings();
let plays = 0;

function api(): typeof AudioContext | null {
	if (typeof window === 'undefined') return null;
	return (
		(window.AudioContext ??
			(window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) ??
		null
	);
}

/** Creates or resumes the context. Must run inside the gesture that needs it. */
function ensure(): Engine | null {
	if (!settings.sound) return null;
	const AC = api();
	if (!AC) return null;
	if (!context) {
		context = new AC();
		engine = createEngine(context);
		engine.setVolume(settings.volume);
	}
	if (context.state === 'suspended') void context.resume().catch(() => {});
	return engine;
}

/**
 * Creates and resumes the context inside a real gesture, whatever the music
 * preference. Safari refuses to unlock audio that was created outside one.
 */
export function unlockAudio(): void {
	ensure();
}

export function configureAudio(next: Settings): void {
	settings = next;
	engine?.setVolume(next.volume);
	if (!next.sound || !next.music) stopBed();
}

export function sfx(voice: Voice): void {
	if (!settings.sound) return;
	const active = ensure();
	if (!active) return;
	plays += 1;
	try {
		active.play(voice);
	} catch {
		// A missing node on an old browser must not break the action that made it.
	}
}

/** How many sounds have actually been handed to the engine. Test-only. */
export function audioPlayCount(): number {
	return plays;
}

export function resetAudioPlayCount(): void {
	plays = 0;
}

/** A low, slow bed. Several quiet layers under a slow filter. */
export function startBed(): void {
	if (!settings.sound || !settings.music) return;
	ensure()?.startBed();
}

export function stopBed(): void {
	engine?.stopBed();
}

// --- measurement -----------------------------------------------------------
// The game cannot be listened to by a test, but it can be rendered offline and
// measured: silence and clipping are both failures.

function peakOf(buffer: AudioBuffer, from = 0): number {
	const data = buffer.getChannelData(0);
	let peak = 0;
	for (let i = Math.floor(from); i < data.length; i++) {
		const value = Math.abs(data[i]);
		if (value > peak) peak = value;
	}
	return peak;
}

async function render(
	seconds: number,
	build: (engine: Engine) => void,
	highpass = 0
): Promise<{ buffer: AudioBuffer; rate: number } | null> {
	if (typeof window === 'undefined' || !window.OfflineAudioContext) return null;
	const rate = 44100;
	const ctx = new OfflineAudioContext(1, Math.ceil(rate * seconds), rate);
	let output: AudioNode = ctx.destination;
	if (highpass > 0) {
		const filter = ctx.createBiquadFilter();
		filter.type = 'highpass';
		filter.frequency.value = highpass;
		filter.connect(ctx.destination);
		output = filter;
	}
	const engine = createEngine(ctx, output);
	engine.setVolume(DEFAULT_VOLUME);
	build(engine);
	return { buffer: await ctx.startRendering(), rate };
}

/** The game's default volume, so measurements describe what a player hears. */
const DEFAULT_VOLUME = 0.6;

/** Peak amplitude of one voice, rendered offline. 0 when offline audio is missing. */
export async function renderPeak(voice: Voice, seconds = 1.2): Promise<number> {
	const result = await render(seconds, (engine) => engine.play(voice, 0));
	return result ? peakOf(result.buffer) : 0;
}

/** What a phone speaker can actually reproduce: peak above 400 Hz. */
export async function renderBandPeak(voice: Voice, seconds = 1.2): Promise<number> {
	const result = await render(seconds, (engine) => engine.play(voice, 0), 400);
	return result ? peakOf(result.buffer) : 0;
}

/** RMS of the decay after the attack — the reverb's contribution. */
export async function renderTail(voice: Voice, seconds = 1.2): Promise<number> {
	const result = await render(seconds, (engine) => engine.play(voice, 0), 400);
	if (!result) return 0;
	const data = result.buffer.getChannelData(0);
	const from = Math.floor(result.rate * 0.5);
	let sum = 0;
	let count = 0;
	for (let i = from; i < data.length; i++) {
		sum += data[i] * data[i];
		count += 1;
	}
	return count > 0 ? Math.sqrt(sum / count) : 0;
}

/** Peak of the bed once it has faded in. */
export async function renderBedPeak(seconds = 6): Promise<number> {
	const result = await render(seconds, (engine) => engine.startBed(0));
	if (!result) return 0;
	return peakOf(result.buffer, result.rate * Math.max(0, seconds - 2));
}

/** The bed above 400 Hz, so it can be compared with a tap on equal terms. */
export async function renderBedBandPeak(seconds = 6): Promise<number> {
	const result = await render(seconds, (engine) => engine.startBed(0), 400);
	if (!result) return 0;
	return peakOf(result.buffer, result.rate * Math.max(0, seconds - 2));
}
