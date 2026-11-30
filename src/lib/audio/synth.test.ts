import { describe, expect, it } from 'vitest';
import { createEngine, type Voice } from './synth';

/** A recording stand-in for the Web Audio graph. */
class FakeParam {
	value = 0;
	set = 0;
	ramps = 0;
	targets: number[] = [];
	events: { method: string; value?: number; time: number }[] = [];
	setValueAtTime(value: number, time = 0) {
		this.value = value;
		this.set += 1;
		this.events.push({ method: 'set', value, time });
		return this;
	}
	linearRampToValueAtTime(value: number, time = 0) {
		this.value = value;
		this.ramps += 1;
		this.events.push({ method: 'linear', value, time });
		return this;
	}
	exponentialRampToValueAtTime(value: number, time = 0) {
		this.value = value;
		this.ramps += 1;
		this.events.push({ method: 'exponential', value, time });
		return this;
	}
	setTargetAtTime(value: number, time = 0) {
		this.value = value;
		this.targets.push(value);
		this.events.push({ method: 'target', value, time });
		return this;
	}
	cancelScheduledValues(time = 0) {
		this.events.push({ method: 'cancel', time });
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
	startAt: number | null = null;
	stopAt: number | null = null;
	start(when = 0, _offset = 0) {
		this.started += 1;
		this.startAt = when;
	}
	stop(when = 0) {
		this.stopped += 1;
		this.stopAt = when;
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

	it('never ramps to zero, which Web Audio refuses', () => {
		const { ctx, synth } = engine();
		for (const voice of VOICES) synth.play(voice, 0);
		const bad = ctx.params.flatMap((p) =>
			p.events.filter((event) => event.method === 'exponential' && (event.value ?? 0) <= 0)
		);
		expect(bad).toHaveLength(0);
	});

	it('never schedules a stop before its start', () => {
		const { ctx, synth } = engine();
		for (const voice of VOICES) synth.play(voice, 10);
		for (const source of ctx.sources) {
			expect(source.startAt, 'started').not.toBeNull();
			expect(source.stopAt, 'stopped').not.toBeNull();
			expect(source.stopAt!).toBeGreaterThanOrEqual(source.startAt!);
		}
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

	it('ducks the bed under a push once it has arrived', () => {
		const { ctx, synth } = engine();
		synth.startBed(0);
		synth.play('print', 10);
		const ducked = ctx.params.some((p) => p.targets.some((value) => value > 0 && value < 0.02));
		expect(ducked).toBe(true);
	});

	it('does not cancel the bed’s fade-in with a sting', () => {
		const { ctx, synth } = engine();
		synth.startBed(0);
		const before = ctx.params.reduce((count, p) => count + p.targets.length, 0);
		synth.play('print', 1);
		const after = ctx.params.reduce((count, p) => count + p.targets.length, 0);
		expect(after).toBe(before);
	});

	it('maps volume onto the master gain', () => {
		const { ctx, synth } = engine();
		synth.setVolume(0.5);
		expect(ctx.params.some((p) => p.targets.includes(0.35))).toBe(true);
		synth.setVolume(3);
		expect(ctx.params.some((p) => p.targets.includes(0.7))).toBe(true);
	});
});
