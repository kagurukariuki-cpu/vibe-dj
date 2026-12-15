import type { DeckSource } from '../types';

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

  async initialize(): Promise<void> {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      throw new Error('getDisplayMedia is not available in this browser');
    }

    if (this.ctx.state === 'suspended') {
      try { await this.ctx.resume(); } catch { /* ignore */ }
    }

    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: true,
    });

    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error(
        'NO_AUDIO_TRACK: You must tick "Share tab audio" in the picker. ' +
        'Pick the YouTube tab (not "Entire screen" or a window).'
      );
    }

    stream.getVideoTracks().forEach((t) => t.stop());

    this.stream = stream;
    this.sourceNode = this.ctx.createMediaStreamSource(stream);

    audioTracks[0].addEventListener('ended', () => {
      this.disconnect();
    });
  }

  connect(destination: AudioNode) {
    this.destination = destination;
    if (this.sourceNode) this.sourceNode.connect(destination);
  }

  play() { /* live capture — always running once initialized */ }
  pause() { /* no-op for live capture */ }
  seek() { /* not supported */ }

  disconnect() {
    if (this.sourceNode) {
      try { this.sourceNode.disconnect(); } catch { /* ok */ }
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.sourceNode = null;
    this.destination = null;
  }

  dispose() { this.disconnect(); }
}
