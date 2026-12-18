export interface SamplerTriggerOpts {
  volume?: number;
  rate?: number;
  mode?: 'oneshot' | 'loop' | 'gate';
  startOffset?: number;
}

export class Sampler {
  ctx: AudioContext;
  out: GainNode;
  buffers = new Map<string, AudioBuffer>();
  active = new Map<string, { src: AudioBufferSourceNode; gain: GainNode }>();
  _volume = 0.9;

  constructor(ctx: AudioContext, dest?: AudioNode) {
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this._volume;
    this.out.connect(dest ?? ctx.destination);
  }

  setVolume(v: number) {
    this._volume = Math.max(0, Math.min(2, v));
    this.out.gain.setTargetAtTime(this._volume, this.ctx.currentTime, 0.01);
  }

  load(key: string, buffer: AudioBuffer) {
    this.buffers.set(key, buffer);
  }

  unload(key: string) {
    this.buffers.delete(key);
    this.stop(key);
  }

  has(key: string) {
    return this.buffers.has(key);
  }

  trigger(key: string, opts: SamplerTriggerOpts = {}) {
    const buf = this.buffers.get(key);
    if (!buf) return null;

    if (opts.mode && opts.mode !== 'oneshot') {
      this.stop(key);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.loop = opts.mode === 'loop';
    src.playbackRate.value = opts.rate ?? 1;

    const g = this.ctx.createGain();
    g.gain.value = opts.volume ?? 1;

    src.connect(g).connect(this.out);
    src.start(this.ctx.currentTime, opts.startOffset ?? 0);

    if (opts.mode && opts.mode !== 'oneshot') {
      this.active.set(key, { src, gain: g });
    }

    return { src, gain: g };
  }

  stop(key: string) {
    const a = this.active.get(key);
    if (!a) return;
    try {
      a.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.015);
      a.src.stop(this.ctx.currentTime + 0.08);
    } catch {}
    this.active.delete(key);
  }

  stopAll() {
    for (const k of Array.from(this.active.keys())) this.stop(k);
  }
}
