import { loadSettings, type Settings } from '../settings';

/**
 * Tiny WebAudio kit: every sound is synthesised, so the game ships with no audio
 * files. Everything is a no-op where the API is missing (jsdom, old browsers),
 * because silence must never break play.
 */
type Voice = 'ui' | 'print' | 'confirm' | 'refuse' | 'alarm' | 'phase';

let context: AudioContext | null = null;
let master: GainNode | null = null;
let bed: { stop: () => void } | null = null;
let settings: Settings = loadSettings();

function api(): typeof AudioContext | null {
	if (typeof window === 'undefined') return null;
	return (window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) ?? null;
}

function ensure(): AudioContext | null {
	if (!settings.sound) return null;
	const AC = api();
	if (!AC) return null;
	if (!context) {
		context = new AC();
		master = context.createGain();
		master.gain.value = settings.volume * 0.5;
		master.connect(context.destination);
	}
	if (context.state === 'suspended') void context.resume();
	return context;
}

export function configureAudio(next: Settings): void {
	settings = next;
	if (master) master.gain.value = next.volume * 0.5;
	if (!next.sound || !next.music) stopBed();
}

function tone(freq: number, to: number, duration: number, type: OscillatorType, level = 0.3): void {
	const ctx = ensure();
	if (!ctx || !master) return;
	const osc = ctx.createOscillator();
	const gain = ctx.createGain();
	const now = ctx.currentTime;
	osc.type = type;
	osc.frequency.setValueAtTime(freq, now);
	osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), now + duration);
	gain.gain.setValueAtTime(level, now);
	gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
	osc.connect(gain).connect(master);
	osc.start(now);
	osc.stop(now + duration);
}

function noise(duration: number, level = 0.15): void {
	const ctx = ensure();
	if (!ctx || !master) return;
	const frames = Math.floor(ctx.sampleRate * duration);
	const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
	const data = buffer.getChannelData(0);
	for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
	const source = ctx.createBufferSource();
	const gain = ctx.createGain();
	gain.gain.value = level;
	source.buffer = buffer;
	source.connect(gain).connect(master);
	source.start();
}

export function sfx(voice: Voice): void {
	if (!settings.sound) return;
	switch (voice) {
		case 'ui':
			tone(640, 520, 0.06, 'square', 0.12);
			break;
		case 'print':
			noise(0.22, 0.12);
			tone(180, 70, 0.24, 'sawtooth', 0.18);
			break;
		case 'confirm':
			tone(520, 520, 0.08, 'sine', 0.2);
			setTimeout(() => tone(780, 780, 0.12, 'sine', 0.16), 70);
			break;
		case 'refuse':
			tone(150, 90, 0.14, 'square', 0.2);
			break;
		case 'alarm':
			tone(880, 660, 0.3, 'triangle', 0.22);
			break;
		case 'phase':
			tone(320, 240, 0.25, 'sine', 0.18);
			break;
	}
}

/** A low, slow bed. Two detuned sines under a breathing filter. */
export function startBed(): void {
	if (!settings.sound || !settings.music || bed) return;
	const ctx = ensure();
	if (!ctx || !master) return;

	const gain = ctx.createGain();
	gain.gain.value = 0.0001;
	gain.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + 3);
	const filter = ctx.createBiquadFilter();
	filter.type = 'lowpass';
	filter.frequency.value = 420;

	const a = ctx.createOscillator();
	a.type = 'sine';
	a.frequency.value = 55;
	const b = ctx.createOscillator();
	b.type = 'sine';
	b.frequency.value = 82.5;
	b.detune.value = 6;

	const lfo = ctx.createOscillator();
	lfo.frequency.value = 0.05;
	const lfoGain = ctx.createGain();
	lfoGain.gain.value = 120;
	lfo.connect(lfoGain).connect(filter.frequency);

	a.connect(filter);
	b.connect(filter);
	filter.connect(gain).connect(master);
	a.start();
	b.start();
	lfo.start();

	bed = {
		stop: () => {
			gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
			setTimeout(() => {
				a.stop();
				b.stop();
				lfo.stop();
			}, 700);
		}
	};
}

export function stopBed(): void {
	bed?.stop();
	bed = null;
}
