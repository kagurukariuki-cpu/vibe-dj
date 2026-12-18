export type BuiltinSampleId =
  | 'kick'
  | 'snare'
  | 'clap'
  | 'closedhat'
  | 'openhat'
  | 'rimshot'
  | 'tom'
  | 'cowbell'
  | 'riser'
  | 'impact'
  | 'subdrop'
  | 'laser'
  | 'stab'
  | 'vinylbrake'
  | 'airhorn'
  | 'boom';

interface Spec {
  duration: number;
  render: (ctx: OfflineAudioContext) => void;
}

function noiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const len = Math.ceil(seconds * ctx.sampleRate);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

const SPECS: Record<BuiltinSampleId, Spec> = {
  kick: {
    duration: 0.45,
    render: (ctx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(180, 0);
      o.frequency.exponentialRampToValueAtTime(48, 0.08);
      o.frequency.exponentialRampToValueAtTime(35, 0.35);
      g.gain.setValueAtTime(0.001, 0);
      g.gain.exponentialRampToValueAtTime(1.0, 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, 0.4);
      o.connect(g).connect(ctx.destination);
      o.start(0);
      o.stop(0.45);
    },
  },
  snare: {
    duration: 0.28,
    render: (ctx) => {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer(ctx, 0.28);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1200;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.9, 0);
      ng.gain.exponentialRampToValueAtTime(0.001, 0.2);
      noise.connect(hp).connect(ng).connect(ctx.destination);
      noise.start(0);
      noise.stop(0.28);

      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(200, 0);
      o.frequency.exponentialRampToValueAtTime(120, 0.1);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.5, 0);
      og.gain.exponentialRampToValueAtTime(0.001, 0.15);
      o.connect(og).connect(ctx.destination);
      o.start(0);
      o.stop(0.15);
    },
  },
  clap: {
    duration: 0.35,
    render: (ctx) => {
      const burstTimes = [0, 0.012, 0.025, 0.04];
      burstTimes.forEach((t, i) => {
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer(ctx, 0.2);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1600;
        bp.Q.value = 1.2;
        const g = ctx.createGain();
        const isLast = i === burstTimes.length - 1;
        const dur = isLast ? 0.22 : 0.025;
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(isLast ? 1 : 0.6, t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        noise.connect(bp).connect(g).connect(ctx.destination);
        noise.start(t);
        noise.stop(t + dur + 0.01);
      });
    },
  },
  closedhat: {
    duration: 0.08,
    render: (ctx) => {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer(ctx, 0.08);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 7000;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.8, 0);
      g.gain.exponentialRampToValueAtTime(0.001, 0.06);
      noise.connect(hp).connect(g).connect(ctx.destination);
      noise.start(0);
      noise.stop(0.08);
    },
  },
  openhat: {
    duration: 0.35,
    render: (ctx) => {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer(ctx, 0.35);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6500;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.8, 0);
      g.gain.exponentialRampToValueAtTime(0.001, 0.32);
      noise.connect(hp).connect(g).connect(ctx.destination);
      noise.start(0);
      noise.stop(0.35);
    },
  },
  rimshot: {
    duration: 0.12,
    render: (ctx) => {
      const o1 = ctx.createOscillator();
      o1.type = 'square';
      o1.frequency.value = 1700;
      const o2 = ctx.createOscillator();
      o2.type = 'square';
      o2.frequency.value = 520;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.6, 0);
      g.gain.exponentialRampToValueAtTime(0.001, 0.04);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1500;
      bp.Q.value = 4;
      o1.connect(bp);
      o2.connect(bp);
      bp.connect(g).connect(ctx.destination);
      o1.start(0);
      o1.stop(0.05);
      o2.start(0);
      o2.stop(0.05);
    },
  },
  tom: {
    duration: 0.45,
    render: (ctx) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(220, 0);
      o.frequency.exponentialRampToValueAtTime(90, 0.15);
      o.frequency.exponentialRampToValueAtTime(65, 0.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, 0);
      g.gain.exponentialRampToValueAtTime(0.9, 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, 0.4);
      o.connect(g).connect(ctx.destination);
      o.start(0);
      o.stop(0.45);
    },
  },
  cowbell: {
    duration: 0.4,
    render: (ctx) => {
      const o1 = ctx.createOscillator();
      o1.type = 'square';
      o1.frequency.value = 545;
      const o2 = ctx.createOscillator();
      o2.type = 'square';
      o2.frequency.value = 815;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 700;
      bp.Q.value = 2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.5, 0);
      g.gain.exponentialRampToValueAtTime(0.001, 0.32);
      o1.connect(bp);
      o2.connect(bp);
      bp.connect(g).connect(ctx.destination);
      o1.start(0);
      o1.stop(0.4);
      o2.start(0);
      o2.stop(0.4);
    },
  },
  riser: {
    duration: 2.2,
    render: (ctx) => {
      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer(ctx, 2.2);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(200, 0);
      bp.frequency.exponentialRampToValueAtTime(8000, 2.0);
      bp.Q.value = 2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, 0);
      g.gain.exponentialRampToValueAtTime(0.8, 2.0);
      g.gain.linearRampToValueAtTime(0, 2.15);
      noise.connect(bp).connect(g).connect(ctx.destination);
      noise.start(0);
      noise.stop(2.2);
    },
  },
  impact: {
    duration: 1.6,
    render: (ctx) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(90, 0);
      o.frequency.exponentialRampToValueAtTime(30, 0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, 0);
      g.gain.exponentialRampToValueAtTime(1, 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, 1.5);
      o.connect(g).connect(ctx.destination);
      o.start(0);
      o.stop(1.6);

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer(ctx, 1.6);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 800;
      bp.Q.value = 0.5;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.6, 0);
      ng.gain.exponentialRampToValueAtTime(0.001, 1.2);
      noise.connect(bp).connect(ng).connect(ctx.destination);
      noise.start(0);
      noise.stop(1.6);
    },
  },
  subdrop: {
    duration: 1.4,
    render: (ctx) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(110, 0);
      o.frequency.exponentialRampToValueAtTime(28, 1.2);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, 0);
      g.gain.exponentialRampToValueAtTime(0.9, 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, 1.3);
      o.connect(g).connect(ctx.destination);
      o.start(0);
      o.stop(1.4);
    },
  },
  laser: {
    duration: 0.45,
    render: (ctx) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(2400, 0);
      o.frequency.exponentialRampToValueAtTime(180, 0.35);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.55, 0);
      g.gain.exponentialRampToValueAtTime(0.001, 0.4);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 4000;
      o.connect(lp).connect(g).connect(ctx.destination);
      o.start(0);
      o.stop(0.45);
    },
  },
  stab: {
    duration: 0.35,
    render: (ctx) => {
      const freqs = [130.81, 196.0, 261.63];
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, 0);
      g.gain.exponentialRampToValueAtTime(0.6, 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, 0.28);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3200, 0);
      lp.frequency.exponentialRampToValueAtTime(400, 0.3);
      lp.Q.value = 2;
      freqs.forEach((f) => {
        for (let d = 0; d < 2; d++) {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = f * (1 + (d === 0 ? -0.004 : 0.004));
          o.connect(lp);
          o.start(0);
          o.stop(0.35);
        }
      });
      lp.connect(g).connect(ctx.destination);
    },
  },
  vinylbrake: {
    duration: 0.7,
    render: (ctx) => {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(420, 0);
      o.frequency.exponentialRampToValueAtTime(35, 0.5);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.45, 0);
      g.gain.exponentialRampToValueAtTime(0.001, 0.6);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(3000, 0);
      lp.frequency.exponentialRampToValueAtTime(180, 0.55);
      o.connect(lp).connect(g).connect(ctx.destination);
      o.start(0);
      o.stop(0.7);

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer(ctx, 0.7);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 600;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.15, 0);
      ng.gain.exponentialRampToValueAtTime(0.001, 0.5);
      noise.connect(hp).connect(ng).connect(ctx.destination);
      noise.start(0);
      noise.stop(0.7);
    },
  },
  airhorn: {
    duration: 1.2,
    render: (ctx) => {
      const blips = [0, 0.22, 0.44];
      blips.forEach((t, i) => {
        const o1 = ctx.createOscillator();
        o1.type = 'sawtooth';
        o1.frequency.setValueAtTime(580, t);
        o1.frequency.linearRampToValueAtTime(620, t + 0.05);
        o1.frequency.linearRampToValueAtTime(600, t + 0.16);
        const o2 = ctx.createOscillator();
        o2.type = 'square';
        o2.frequency.setValueAtTime(870, t);
        o2.frequency.linearRampToValueAtTime(930, t + 0.05);
        o2.frequency.linearRampToValueAtTime(900, t + 0.16);
        const g = ctx.createGain();
        const dur = i === 2 ? 0.5 : 0.16;
        g.gain.setValueAtTime(0.001, t);
        g.gain.exponentialRampToValueAtTime(0.55, t + 0.005);
        g.gain.setValueAtTime(0.55, t + dur - 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 800;
        bp.Q.value = 1.5;
        o1.connect(bp);
        o2.connect(bp);
        bp.connect(g).connect(ctx.destination);
        o1.start(t);
        o1.stop(t + dur + 0.01);
        o2.start(t);
        o2.stop(t + dur + 0.01);
      });
    },
  },
  boom: {
    duration: 0.9,
    render: (ctx) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(60, 0);
      o.frequency.exponentialRampToValueAtTime(28, 0.4);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, 0);
      g.gain.exponentialRampToValueAtTime(1, 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, 0.8);
      const ws = ctx.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        const x = i / 512 - 1;
        curve[i] = Math.tanh(x * 2);
      }
      ws.curve = curve;
      o.connect(ws).connect(g).connect(ctx.destination);
      o.start(0);
      o.stop(0.9);
    },
  },
};

export async function renderBuiltin(id: BuiltinSampleId, sampleRate = 44100): Promise<AudioBuffer> {
  const spec = SPECS[id];
  const length = Math.ceil(spec.duration * sampleRate);
  const offline = new OfflineAudioContext(2, length, sampleRate);
  spec.render(offline);
  return offline.startRendering();
}

export async function renderAllBuiltins(sampleRate = 44100): Promise<Record<BuiltinSampleId, AudioBuffer>> {
  const ids = Object.keys(SPECS) as BuiltinSampleId[];
  const entries = await Promise.all(ids.map(async (id) => [id, await renderBuiltin(id, sampleRate)] as const));
  return Object.fromEntries(entries) as Record<BuiltinSampleId, AudioBuffer>;
}
