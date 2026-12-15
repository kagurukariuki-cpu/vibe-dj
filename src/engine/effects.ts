function makeImpulse(ctx: AudioContext, duration: number, decay: number): AudioBuffer {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * duration);
  const buf = ctx.createBuffer(2, len, rate);
  for (let c = 0; c < 2; c++) {
    const data = buf.getChannelData(c);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return buf;
}

export class EchoEffect {
  input: GainNode;
  output: GainNode;
  private delay: DelayNode;
  private feedback: GainNode;
  private wet: GainNode;
  private dry: GainNode;

  constructor(ctx: AudioContext) {
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    this.delay = ctx.createDelay(2);
    this.delay.delayTime.value = 0.25;
    this.feedback = ctx.createGain();
    this.feedback.gain.value = 0.4;
    this.wet = ctx.createGain();
    this.wet.gain.value = 0;
    this.dry = ctx.createGain();
    this.dry.gain.value = 1;

    this.input.connect(this.dry).connect(this.output);
    this.input.connect(this.delay).connect(this.wet).connect(this.output);
    this.delay.connect(this.feedback).connect(this.delay);
  }

  setMix(v: number) {
    this.wet.gain.value = v;
    this.dry.gain.value = 1 - v * 0.5;
  }

  setDelay(seconds: number) {
    this.delay.delayTime.value = Math.max(0.01, Math.min(2, seconds));
  }
}

export class ReverbEffect {
  input: GainNode;
  output: GainNode;
  private wet: GainNode;
  private dry: GainNode;

  constructor(ctx: AudioContext) {
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    const convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(ctx, 1.5, 2);
    this.wet = ctx.createGain();
    this.wet.gain.value = 0;
    this.dry = ctx.createGain();
    this.dry.gain.value = 1;

    this.input.connect(this.dry).connect(this.output);
    this.input.connect(convolver).connect(this.wet).connect(this.output);
  }

  setMix(v: number) {
    this.wet.gain.value = v * 0.6;
    this.dry.gain.value = 1 - v * 0.3;
  }
}

export class FlangerEffect {
  input: GainNode;
  output: GainNode;
  private wet: GainNode;
  private dry: GainNode;

  constructor(ctx: AudioContext) {
    this.input = ctx.createGain();
    this.output = ctx.createGain();
    const delay = ctx.createDelay(0.05);
    delay.delayTime.value = 0.005;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.3;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.002;
    lfo.connect(lfoGain).connect(delay.delayTime);
    lfo.start();

    this.wet = ctx.createGain();
    this.wet.gain.value = 0;
    this.dry = ctx.createGain();
    this.dry.gain.value = 1;

    this.input.connect(this.dry).connect(this.output);
    this.input.connect(delay).connect(this.wet).connect(this.output);
  }

  setMix(v: number) {
    this.wet.gain.value = v;
    this.dry.gain.value = 1 - v * 0.5;
  }
}
