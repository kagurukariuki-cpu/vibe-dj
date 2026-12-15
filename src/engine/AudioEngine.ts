import { bus } from './ControlBus';
import type { DeckSource } from './types';
import { EchoEffect, ReverbEffect, FlangerEffect } from './effects';
import { MasterFx } from './masterFx';

interface DeckChain {
  input: GainNode;
  eqLow: BiquadFilterNode;
  eqMid: BiquadFilterNode;
  eqHigh: BiquadFilterNode;
  filter: BiquadFilterNode;
  echo: EchoEffect;
  reverb: ReverbEffect;
  flanger: FlangerEffect;
  deckGain: GainNode;
  crossfaderGain: GainNode;
  source: DeckSource | null;
}

export class AudioEngine {
  private ctx: AudioContext;
  private decks: Record<'A' | 'B', DeckChain>;
  private masterGain: GainNode;
  private masterFx: MasterFx;
  private analyser: AnalyserNode;

  constructor() {
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterFx = new MasterFx(this.ctx);
    this.analyser = this.ctx.createAnalyser();

    this.masterGain.connect(this.masterFx.input);
    this.masterFx.output.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    this.decks = {
      A: this.createDeckChain(),
      B: this.createDeckChain(),
    };

    bus.on('crossfader', (value: number) => this.setCrossfader(value));
    bus.on('deck.play', ({ deck }: { deck: 'A' | 'B' }) => {
      this.decks[deck].source?.play();
    });
    bus.on('deck.pause', ({ deck }: { deck: 'A' | 'B' }) => {
      this.decks[deck].source?.pause();
    });
    bus.on('deck.gain', ({ deck, value }: { deck: 'A' | 'B'; value: number }) => {
      this.decks[deck].deckGain.gain.value = value;
    });
    bus.on('deck.eq', ({ deck, band, value }: { deck: 'A' | 'B'; band: string; value: number }) => {
      const chain = this.decks[deck];
      if (band === 'low') chain.eqLow.gain.value = value;
      if (band === 'mid') chain.eqMid.gain.value = value;
      if (band === 'high') chain.eqHigh.gain.value = value;
    });
    bus.on('deck.filter', ({ deck, value }: { deck: 'A' | 'B'; value: number }) => {
      const freq = 200 * Math.pow(100, value);
      this.decks[deck].filter.frequency.value = freq;
    });
    bus.on('deck.loop', ({ deck, start, end }: { deck: 'A' | 'B'; start: number; end: number }) => {
      this.decks[deck].source?.setLoop?.(start, end);
    });
    bus.on('deck.loop.enabled', ({ deck, enabled }: { deck: 'A' | 'B'; enabled: boolean }) => {
      this.decks[deck].source?.setLoopEnabled?.(enabled);
    });
    bus.on('deck.tempo', ({ deck, value }: { deck: 'A' | 'B'; value: number }) => {
      this.decks[deck].source?.setPlaybackRate?.(value);
    });
    bus.on('deck.echo', ({ deck, mix, delaySeconds }: { deck: 'A' | 'B'; mix: number; delaySeconds?: number }) => {
      this.decks[deck].echo.setMix(mix);
      if (delaySeconds !== undefined) this.decks[deck].echo.setDelay(delaySeconds);
    });
    bus.on('deck.reverb', ({ deck, mix }: { deck: 'A' | 'B'; mix: number }) => {
      this.decks[deck].reverb.setMix(mix);
    });
    bus.on('deck.flanger', ({ deck, mix }: { deck: 'A' | 'B'; mix: number }) => {
      this.decks[deck].flanger.setMix(mix);
    });
    bus.on('master.echo', ({ mix, delaySeconds }: { mix: number; delaySeconds?: number }) => {
      this.masterFx.echo.setMix(mix);
      if (delaySeconds !== undefined) this.masterFx.echo.setDelay(delaySeconds);
    });
    bus.on('master.reverb', ({ mix }: { mix: number }) => {
      this.masterFx.reverb.setMix(mix);
    });
  }

  private createDeckChain(): DeckChain {
    const input = this.ctx.createGain();
    const eqLow = this.ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 200;
    const eqMid = this.ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1000;
    eqMid.Q.value = 1;
    const eqHigh = this.ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 4000;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 20000;
    filter.Q.value = 0.7;
    const echo = new EchoEffect(this.ctx);
    const reverb = new ReverbEffect(this.ctx);
    const flanger = new FlangerEffect(this.ctx);
    const deckGain = this.ctx.createGain();
    deckGain.gain.value = 1;
    const crossfaderGain = this.ctx.createGain();
    crossfaderGain.gain.value = 0.5;

    input.connect(eqLow);
    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(filter);
    filter.connect(echo.input);
    echo.output.connect(reverb.input);
    reverb.output.connect(flanger.input);
    flanger.output.connect(deckGain);
    deckGain.connect(crossfaderGain);
    crossfaderGain.connect(this.masterGain);

    return { input, eqLow, eqMid, eqHigh, filter, echo, reverb, flanger, deckGain, crossfaderGain, source: null };
  }

  loadSource(deck: 'A' | 'B', source: DeckSource) {
    const chain = this.decks[deck];
    if (chain.source) {
      chain.source.disconnect();
      chain.source.dispose();
    }
    chain.source = source;
    source.connect(chain.input);
    bus.emit('deck.source.loaded', { deck, kind: source.kind });
  }

  setCrossfader(value: number) {
    const a = Math.cos((value * Math.PI) / 2);
    const b = Math.sin((value * Math.PI) / 2);
    this.decks.A.crossfaderGain.gain.value = a;
    this.decks.B.crossfaderGain.gain.value = b;
  }

  seekDeck(deck: 'A' | 'B', time: number) {
    this.decks[deck].source?.seek(time);
  }

  getDeckPosition(deck: 'A' | 'B'): number {
    const src = this.decks[deck].source;
    if (src && typeof src.getPosition === 'function') {
      return src.getPosition();
    }
    return 0;
  }

  getDeckBuffer(deck: 'A' | 'B'): AudioBuffer | undefined {
    const src = this.decks[deck].source as any;
    return src?.buffer ?? undefined;
  }

  get context() { return this.ctx; }
  get master() { return this.masterGain; }
  get analyserNode() { return this.analyser; }
}
