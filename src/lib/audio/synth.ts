/**
 * The audio engine: a small, framework-free synth. Everything is generated at
 * runtime — no files — and `createEngine` works against a live AudioContext or
 * an OfflineAudioContext, which is how the tests measure loudness and clipping.
 */

export type Voice = 'ui' | 'print' | 'confirm' | 'refuse' | 'alarm' | 'phase';

export interface Engine {
	play(voice: Voice, at?: number): void;
	startBed(at?: number): void;
	stopBed(at?: number): void;
	setVolume(volume: number): void;
	duck(at?: number): void;
}

/** Below this, exponential ramps are inaudible; they must never reach zero. */
const SILENCE = 0.0001;
const BED_LEVEL = 0.042;
const BED_DUCK = 0.3;

interface ToneOptions {
	freq: number;
	to?: number;
	type?: OscillatorType;
	level: number;
	dur: number;
	attack?: number;
	/** Adds a quiet octave above; 0..1 relative to the main level. */
	partial?: number;
	pan?: number;
	/** Lowpass the body, for wooden or mechanical sounds. */
	filterHz?: number;
	/** Hz of pitch wobble (a siren, not a note). */
	vibrato?: { rate: number; cents: number };
}

interface NoiseOptions {
	dur: number;
	level: number;
	/** Band centre for a tick; ignored for a plain thud. */
	freq?: number;
	q?: number;
	pan?: number;
	attack?: number;
}

function envelope(param: AudioParam, at: number, attack: number, dur: number, peak: number): void {
	param.cancelScheduledValues(at);
	param.setValueAtTime(SILENCE, at);
	param.linearRampToValueAtTime(Math.max(peak, SILENCE), at + attack);
	param.exponentialRampToValueAtTime(SILENCE, at + attack + dur);
}

/** One white-noise buffer per context, reused and read from a random offset. */
const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
	const cached = noiseBuffers.get(ctx);
	if (cached) return cached;
	const length = Math.floor(ctx.sampleRate);
	const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
	const data = buffer.getChannelData(0);
	for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
	noiseBuffers.set(ctx, buffer);
	return buffer;
}

export function createEngine(ctx: BaseAudioContext, output: AudioNode = ctx.destination): Engine {
	const time = () => ctx.currentTime;

	/** Every voice lands here: dry to the tone shelf, a little into the room. */
	const master = ctx.createGain();
	master.gain.value = 0.7;

	const shelf = ctx.createBiquadFilter();
	shelf.type = 'lowpass';
	shelf.frequency.value = 12000;

	const compressor = ctx.createDynamicsCompressor();
	compressor.threshold.value = -18;
	compressor.knee.value = 12;
	compressor.ratio.value = 4;
	compressor.attack.value = 0.003;
	compressor.release.value = 0.12;

	shelf.connect(compressor).connect(master).connect(output);

	const reverb = ctx.createConvolver();
	// `normalize` scales a full-scale impulse down to near-silence. Set it
	// before assigning the buffer: after assignment it has no effect.
	reverb.normalize = false;
	reverb.buffer = impulse(ctx);
	const wet = ctx.createGain();
	wet.gain.value = 3;
	// The room sits behind the same tone shelf as the dry signal.
	reverb.connect(wet).connect(shelf);

	function impulse(source: BaseAudioContext): AudioBuffer {
		const seconds = 1.1;
		const length = Math.floor(source.sampleRate * seconds);
		const buffer = source.createBuffer(2, length, source.sampleRate);
		for (let channel = 0; channel < 2; channel++) {
			const data = buffer.getChannelData(channel);
			// A one-pole lowpass darkens the tail so the reverb is felt, not heard
			// as white noise.
			let previous = 0;
			for (let i = 0; i < length; i++) {
				const white = Math.random() * 2 - 1;
				previous = previous * 0.72 + white * 0.28;
				data[i] = previous * Math.pow(1 - i / length, 3.2) * 0.045;
			}
		}
		return buffer;
	}

	function voiceBus(wetAmount: number): GainNode {
		const bus = ctx.createGain();
		bus.gain.value = 1;
		bus.connect(shelf);
		if (wetAmount > 0) {
			const send = ctx.createGain();
			send.gain.value = wetAmount;
			bus.connect(send).connect(reverb);
		}
		return bus;
	}

	function tone(out: AudioNode, at: number, options: ToneOptions): void {
		const {
			freq,
			to = freq,
			type = 'sine',
			level,
			dur,
			attack = 0.003,
			partial = 0,
			pan = 0,
			filterHz,
			vibrato
		} = options;

		const body = ctx.createGain();
		envelope(body.gain, at, attack, dur, level);

		let tail: AudioNode = body;
		if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
			const panner = ctx.createStereoPanner();
			panner.pan.value = pan;
			body.connect(panner);
			tail = panner;
		}

		if (filterHz) {
			const filter = ctx.createBiquadFilter();
			filter.type = 'lowpass';
			filter.frequency.value = filterHz;
			tail.connect(filter).connect(out);
		} else {
			tail.connect(out);
		}

		const osc = ctx.createOscillator();
		osc.type = type;
		osc.frequency.setValueAtTime(Math.max(20, freq), at);
		if (to !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), at + attack + dur);
		osc.connect(body);
		osc.start(at);
		osc.stop(at + attack + dur + 0.02);

		if (vibrato) {
			const lfo = ctx.createOscillator();
			lfo.frequency.value = vibrato.rate;
			const depth = ctx.createGain();
			depth.gain.value = vibrato.cents;
			lfo.connect(depth).connect(osc.detune);
			lfo.start(at);
			lfo.stop(at + attack + dur + 0.02);
		}

		if (partial > 0) {
			const overtone = ctx.createGain();
			envelope(overtone.gain, at, attack, dur * 0.8, level * partial);
			const octave = ctx.createOscillator();
			octave.type = 'sine';
			octave.frequency.setValueAtTime(Math.max(20, freq * 2), at);
			octave.connect(overtone).connect(out);
			octave.start(at);
			octave.stop(at + attack + dur + 0.02);
		}
	}

	function noise(out: AudioNode, at: number, options: NoiseOptions): void {
		const { dur, level, freq = 900, q = 0.8, pan = 0, attack = 0.002 } = options;

		const gain = ctx.createGain();
		envelope(gain.gain, at, attack, dur, level);

		let tail: AudioNode = gain;
		if (pan !== 0 && typeof ctx.createStereoPanner === 'function') {
			const panner = ctx.createStereoPanner();
			panner.pan.value = pan;
			gain.connect(panner);
			tail = panner;
		}

		const filter = ctx.createBiquadFilter();
		filter.type = 'bandpass';
		filter.frequency.value = freq;
		filter.Q.value = q;

		const source = ctx.createBufferSource();
		source.buffer = noiseBuffer(ctx);
		source.loop = true;
		source.connect(filter).connect(tail).connect(out);
		source.start(at, Math.random() * 0.9);
		source.stop(at + attack + dur + 0.02);
	}

	// --- voices -------------------------------------------------------------

	const lastPlayed = new Map<Voice, number>();
	const MIN_GAP: Partial<Record<Voice, number>> = { ui: 0.035, print: 0.06 };

	function play(voice: Voice, at = time()): void {
		const gap = MIN_GAP[voice];
		if (gap !== undefined) {
			const previous = lastPlayed.get(voice);
			if (previous !== undefined && at - previous < gap) return;
			lastPlayed.set(voice, at);
		}

		switch (voice) {
			case 'ui': {
				const out = voiceBus(0.04);
				noise(out, at, { dur: 0.012, level: 0.06, freq: 4200, q: 0.7 });
				tone(out, at, { freq: 1250, to: 950, level: 0.15, dur: 0.045 });
				break;
			}
			case 'print': {
				const out = voiceBus(0.12);
				// Paper through the rollers, then the mechanism, then the weight.
				noise(out, at, { dur: 0.085, level: 0.14, freq: 2200, q: 0.9, pan: -0.15 });
				noise(out, at + 0.035, { dur: 0.07, level: 0.09, freq: 3000, q: 1.2, pan: 0.25 });
				tone(out, at, { freq: 320, to: 180, type: 'square', level: 0.06, dur: 0.05, filterHz: 900 });
				tone(out, at, { freq: 110, to: 48, level: 0.15, dur: 0.18 });
				break;
			}
			case 'confirm': {
				const out = voiceBus(0.18);
				tone(out, at, { freq: 660, level: 0.18, dur: 0.32, attack: 0.004, partial: 0.12 });
				tone(out, at + 0.09, { freq: 990, level: 0.13, dur: 0.26, attack: 0.004, partial: 0.08 });
				break;
			}
			case 'refuse': {
				const out = voiceBus(0.06);
				tone(out, at, { freq: 360, to: 240, type: 'triangle', level: 0.3, dur: 0.11, filterHz: 1600 });
				noise(out, at, { dur: 0.035, level: 0.1, freq: 1200, q: 0.9 });
				noise(out, at, { dur: 0.05, level: 0.08, freq: 500, q: 0.7 });
				break;
			}
			case 'alarm': {
				const out = voiceBus(0.14);
				tone(out, at, {
					freq: 420,
					to: 300,
					type: 'triangle',
					level: 0.16,
					dur: 0.6,
					attack: 0.04,
					vibrato: { rate: 6, cents: 60 }
				});
				tone(out, at, { freq: 70, level: 0.08, dur: 0.5, attack: 0.05 });
				break;
			}
			case 'phase': {
				const out = voiceBus(0.2);
				const swell = ctx.createBiquadFilter();
				swell.type = 'lowpass';
				swell.frequency.setValueAtTime(300, at);
				swell.frequency.exponentialRampToValueAtTime(1800, at + 0.18);
				swell.frequency.exponentialRampToValueAtTime(500, at + 0.7);
				swell.connect(out);

				const body = ctx.createGain();
				envelope(body.gain, at, 0.05, 0.7, 0.12);
				body.connect(swell);
				for (const detune of [0, 5]) {
					const saw = ctx.createOscillator();
					saw.type = 'sawtooth';
					saw.frequency.value = 110;
					saw.detune.value = detune;
					saw.connect(body);
					saw.start(at);
					saw.stop(at + 0.8);
				}
				tone(out, at, { freq: 60, level: 0.1, dur: 0.7, attack: 0.06 });
				noise(out, at, { dur: 0.55, level: 0.05, freq: 1400, q: 0.5, attack: 0.35 });
				break;
			}
		}

		if (voice === 'print' || voice === 'phase') duck(at);
	}

	// --- bed ----------------------------------------------------------------

	let bedGain: GainNode | null = null;
	let bedSources: AudioScheduledSourceNode[] = [];
	let bedFadeEndsAt = 0;

	function startBed(at = time()): void {
		if (bedGain) return;

		const gain = ctx.createGain();
		gain.gain.setValueAtTime(SILENCE, at);
		gain.gain.exponentialRampToValueAtTime(BED_LEVEL, at + 4);
		gain.connect(shelf);
		bedGain = gain;
		bedFadeEndsAt = at + 4;

		const sources: AudioScheduledSourceNode[] = [];

		const layer = (level: number): GainNode => {
			const g = ctx.createGain();
			g.gain.value = level;
			g.connect(gain);
			return g;
		};

		// Sub, breathing.
		const sub = ctx.createOscillator();
		sub.type = 'sine';
		sub.frequency.value = 55;
		const subGain = layer(0.5);
		const subLfo = ctx.createOscillator();
		subLfo.frequency.value = 0.06;
		const subDepth = ctx.createGain();
		subDepth.gain.value = 0.14;
		subLfo.connect(subDepth).connect(subGain.gain);
		sub.connect(subGain);
		sources.push(sub, subLfo);

		// Two detuned saws behind a drifting lowpass.
		const room = ctx.createBiquadFilter();
		room.type = 'lowpass';
		room.frequency.value = 300;
		const roomGain = layer(0.22);
		room.connect(roomGain);
		const drift = ctx.createOscillator();
		drift.frequency.value = 0.03;
		const driftDepth = ctx.createGain();
		driftDepth.gain.value = 120;
		drift.connect(driftDepth).connect(room.frequency);
		sources.push(drift);
		for (const detune of [0, 7]) {
			const saw = ctx.createOscillator();
			saw.type = 'sawtooth';
			saw.frequency.value = 110;
			saw.detune.value = detune;
			saw.connect(room);
			sources.push(saw);
		}

		// Room noise, slowly wandering.
		const air = ctx.createBufferSource();
		air.buffer = noiseBuffer(ctx);
		air.loop = true;
		const airFilter = ctx.createBiquadFilter();
		airFilter.type = 'bandpass';
		airFilter.frequency.value = 900;
		airFilter.Q.value = 0.8;
		const airGain = layer(0.05);
		air.connect(airFilter).connect(airGain);
		sources.push(air);

		// A distant fifth that swells every seventeen seconds.
		const fifth = ctx.createOscillator();
		fifth.type = 'sine';
		fifth.frequency.value = 165;
		const fifthGain = layer(0.045);
		const swell = ctx.createOscillator();
		swell.frequency.value = 1 / 17;
		const swellDepth = ctx.createGain();
		swellDepth.gain.value = 0.03;
		swell.connect(swellDepth).connect(fifthGain.gain);
		fifth.connect(fifthGain);
		sources.push(fifth, swell);

		for (const source of sources) source.start(at);
		bedSources = sources;
	}

	function stopBed(at = time()): void {
		if (!bedGain) return;
		const gain = bedGain;
		const sources = bedSources;
		gain.gain.cancelScheduledValues(at);
		gain.gain.setValueAtTime(Math.max(gain.gain.value, SILENCE), at);
		gain.gain.exponentialRampToValueAtTime(SILENCE, at + 1.2);
		for (const source of sources) {
			try {
				source.stop(at + 1.3);
			} catch {
				// Already stopped; nothing to do.
			}
		}
		bedGain = null;
		bedSources = [];
	}

	function duck(at = time()): void {
		// The bed is still arriving; let it arrive rather than cancelling its fade.
		if (!bedGain || at < bedFadeEndsAt) return;
		const param = bedGain.gain;
		const level = BED_LEVEL * BED_DUCK;
		param.cancelScheduledValues(at);
		param.setTargetAtTime(level, at, 0.04);
		param.setTargetAtTime(BED_LEVEL, at + 0.24, 0.09);
	}

	function setVolume(volume: number): void {
		const clamped = Math.min(1, Math.max(0, volume));
		master.gain.setTargetAtTime(clamped * 0.7, time(), 0.04);
	}

	return { play, startBed, stopBed, setVolume, duck };
}
