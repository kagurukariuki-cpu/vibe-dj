import type { DeckSource } from '../types';

export class FileSource implements DeckSource {
  kind = 'file' as const;
  supportsSeek = true;
  supportsPersistence = true;
  supportsExport = true;
  supportsAnalysis = 'full' as const;
  duration: number;

  private buffer: AudioBuffer;
  private ctx: AudioContext;
  private node: AudioBufferSourceNode | null = null;
  private destination: AudioNode | null = null;
  private offset = 0;
  private startedAt = 0;
  private playing = false;

  constructor(ctx: AudioContext, buffer: AudioBuffer) {
    this.ctx = ctx;
    this.buffer = buffer;
    this.duration = buffer.duration;
  }

  connect(destination: AudioNode) {
    this.destination = destination;
  }

  play() {
    if (this.playing || !this.destination) return;
    this.node = this.ctx.createBufferSource();
    this.node.buffer = this.buffer;
    this.node.connect(this.destination);
    this.node.start(0, this.offset);
    this.startedAt = this.ctx.currentTime - this.offset;
    this.playing = true;
  }

  pause() {
    if (!this.playing || !this.node) return;
    this.offset = this.ctx.currentTime - this.startedAt;
    if (this.offset > this.duration) this.offset = 0;
    this.node.stop();
    this.node.disconnect();
    this.node = null;
    this.playing = false;
  }

  seek(time: number) {
    this.offset = Math.max(0, Math.min(time, this.duration));
    if (this.playing) {
      this.pause();
      this.play();
    }
  }

  getPosition(): number {
    if (!this.playing) return this.offset;
    const pos = this.ctx.currentTime - this.startedAt;
    return Math.min(pos, this.duration);
  }

  disconnect() {
    if (this.node) {
      this.node.disconnect();
      this.node = null;
    }
    this.destination = null;
    this.playing = false;
  }

  dispose() {
    this.disconnect();
  }
}
