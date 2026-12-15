import type { DeckSource } from '../types';

/**
 * Desktop-only tab-audio capture source.
 * Mixing only — supportsPersistence and supportsExport are false by design.
 */
export class YouTubeSource implements DeckSource {
  kind = 'capture' as const;
  supportsSeek = false;
  supportsPersistence = false;
  supportsExport = false;
  supportsAnalysis = 'realtime' as const;
  duration = Infinity;

  private ctx: AudioContext;
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private destination: AudioNode | null = null;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
  }

  async initialize() {
    this.stream = await navigator.mediaDevices.getDisplayMedia({
      audio: true,
      video: true,
    });
    this.sourceNode = this.ctx.createMediaStreamSource(this.stream);
  }

  connect(destination: AudioNode) {
    this.destination = destination;
    if (this.sourceNode) this.sourceNode.connect(destination);
  }

  play() { /* capture is always live once initialized */ }
  pause() { /* no-op for live capture */ }
  seek() { /* not supported */ }

  disconnect() {
    if (this.sourceNode) this.sourceNode.disconnect();
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.sourceNode = null;
  }

  dispose() { this.disconnect(); }
}
