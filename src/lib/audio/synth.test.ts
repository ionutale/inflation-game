import { describe, expect, it } from 'vitest';
import { createEngine, type Voice } from './synth';

/** A recording stand-in for the Web Audio graph. */
class FakeParam {
	value = 0;
	set = 0;
	ramps = 0;
	targets: number[] = [];
	setValueAtTime(value: number) {
		this.value = value;
		this.set += 1;
		return this;
	}
	linearRampToValueAtTime(value: number) {
		this.value = value;
		this.ramps += 1;
		return this;
	}
	exponentialRampToValueAtTime(value: number) {
		this.value = value;
		this.ramps += 1;
		return this;
	}
	setTargetAtTime(value: number) {
		this.value = value;
		this.targets.push(value);
		return this;
	}
	cancelScheduledValues() {
		return this;
	}
}

class FakeNode {
	connections: unknown[] = [];
	connect(target: unknown) {
		this.connections.push(target);
		return target;
	}
}

class FakeGain extends FakeNode {
	gain = new FakeParam();
}

class FakeSource extends FakeNode {
	started = 0;
	stopped = 0;
	start(_when = 0, _offset = 0) {
		this.started += 1;
	}
	stop(_when = 0) {
		this.stopped += 1;
	}
}

class FakeOscillator extends FakeSource {
	type: OscillatorType = 'sine';
	frequency = new FakeParam();
	detune = new FakeParam();
}

class FakeBufferSource extends FakeSource {
	buffer: unknown = null;
	loop = false;
}

class FakeContext {
	currentTime = 0;
	sampleRate = 44100;
	state = 'running';
	destination = new FakeNode();
	sources: FakeSource[] = [];
	params: FakeParam[] = [];
	compressors = 0;
	convolvers = 0;

	private param(): FakeParam {
		const p = new FakeParam();
		this.params.push(p);
		return p;
	}

	createGain() {
		const g = new FakeGain();
		g.gain = this.param();
		return g;
	}
	createOscillator() {
		const o = new FakeOscillator();
		o.frequency = this.param();
		o.detune = this.param();
		this.sources.push(o);
		return o;
	}
	createBufferSource() {
		const s = new FakeBufferSource();
		this.sources.push(s);
		return s;
	}
	createBiquadFilter() {
		return {
			type: 'lowpass',
			frequency: this.param(),
			Q: this.param(),
			connect: (target: unknown) => target
		};
	}
	createConvolver() {
		this.convolvers += 1;
		return { buffer: null, connect: (t: unknown) => t };
	}
	createDynamicsCompressor() {
		this.compressors += 1;
		return {
			threshold: this.param(),
			knee: this.param(),
			ratio: this.param(),
			attack: this.param(),
			release: this.param(),
			connect: (t: unknown) => t
		};
	}
	createStereoPanner() {
		return { pan: this.param(), connect: (t: unknown) => t };
	}
	createBuffer(_channels: number, length: number, rate: number) {
		return {
			length,
			sampleRate: rate,
			getChannelData: () => new Float32Array(length)
		};
	}
}

function engine() {
	const ctx = new FakeContext();
	return { ctx, synth: createEngine(ctx as unknown as BaseAudioContext) };
}

const VOICES: Voice[] = ['ui', 'print', 'confirm', 'refuse', 'alarm', 'phase'];

describe('audio engine', () => {
	it('builds a limited, reverberant bus', () => {
		const { ctx } = engine();
		expect(ctx.compressors).toBe(1);
		expect(ctx.convolvers).toBe(1);
	});

	it.each(VOICES)('every source of %s is started and stopped', (voice) => {
		const { ctx, synth } = engine();
		synth.play(voice);
		expect(ctx.sources.length).toBeGreaterThan(0);
		for (const source of ctx.sources) {
			expect(source.started).toBe(1);
			expect(source.stopped).toBe(1);
		}
	});

	it('layers the print sound instead of firing one tone', () => {
		const { ctx, synth } = engine();
		synth.play('print');
		expect(ctx.sources.length).toBeGreaterThanOrEqual(4);
	});

	it('throttles repeated taps inside 35 ms', () => {
		const { ctx, synth } = engine();
		synth.play('ui', 10);
		const first = ctx.sources.length;
		synth.play('ui', 10.01);
		expect(ctx.sources.length).toBe(first);
		synth.play('ui', 10.04);
		expect(ctx.sources.length).toBeGreaterThan(first);
	});

	it('throttles repeated pushes inside 60 ms', () => {
		const { ctx, synth } = engine();
		synth.play('print', 10);
		const first = ctx.sources.length;
		synth.play('print', 10.05);
		expect(ctx.sources.length).toBe(first);
	});

	it('starts the bed once, and stops every layer', () => {
		const { ctx, synth } = engine();
		synth.startBed(0);
		const layers = ctx.sources.length;
		expect(layers).toBeGreaterThanOrEqual(7);
		synth.startBed(1);
		expect(ctx.sources.length).toBe(layers);
		synth.stopBed(2);
		for (const source of ctx.sources) expect(source.stopped).toBe(1);
	});

	it('ducks the bed under a push', () => {
		const { ctx, synth } = engine();
		synth.startBed(0);
		synth.play('print', 0.5);
		const ducked = ctx.params.some((p) => p.targets.some((value) => value > 0 && value < 0.02));
		expect(ducked).toBe(true);
	});

	it('maps volume onto the master gain', () => {
		const { ctx, synth } = engine();
		synth.setVolume(0.5);
		expect(ctx.params.some((p) => p.targets.includes(0.35))).toBe(true);
		synth.setVolume(3);
		expect(ctx.params.some((p) => p.targets.includes(0.7))).toBe(true);
	});
});
