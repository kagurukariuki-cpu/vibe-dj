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
  private loopStart = 0;
  private loopEnd = 0;
  private loopEnabled = false;
  private playbackRate = 1;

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
    let startOffset = this.offset;
    if (this.loopEnabled && this.loopEnd > this.loopStart) {
      if (startOffset >= this.loopEnd || startOffset < this.loopStart) {
        startOffset = this.loopStart;
      }
    }
    this.offset = startOffset;

    this.node = this.ctx.createBufferSource();
    this.node.buffer = this.buffer;
    this.node.playbackRate.value = this.playbackRate;
    if (this.loopEnabled && this.loopEnd > this.loopStart) {
      this.node.loop = true;
      this.node.loopStart = this.loopStart;
      this.node.loopEnd = this.loopEnd;
    }
    this.node.connect(this.destination);
    this.node.start(0, startOffset);
    this.startedAt = this.ctx.currentTime;
    this.playing = true;
  }

  pause() {
    if (!this.playing || !this.node) return;
    this.offset = this.getPosition();
    try { this.node.stop(); } catch { /* already stopped */ }
    this.node.disconnect();
    this.node = null;
    this.playing = false;
  }

  seek(time: number) {
    const clamped = Math.max(0, Math.min(time, this.duration));
    const wasPlaying = this.playing;
    if (wasPlaying) this.pause();
    this.offset = clamped;
    if (wasPlaying) this.play();
  }

  getPosition(): number {
    if (!this.playing) return this.offset;
    const elapsed = this.ctx.currentTime - this.startedAt;
    let pos = this.offset + elapsed * this.playbackRate;
    if (this.loopEnabled && this.loopEnd > this.loopStart && pos >= this.loopEnd) {
      const loopLen = this.loopEnd - this.loopStart;
      pos = this.loopStart + ((pos - this.loopStart) % loopLen);
    }
    return Math.min(pos, this.duration);
  }

  setLoop(start: number, end: number) {
    this.loopStart = Math.max(0, start);
    this.loopEnd = Math.min(end, this.duration);
    if (this.node) {
      this.node.loopStart = this.loopStart;
      this.node.loopEnd = this.loopEnd;
    }
  }

  setLoopEnabled(enabled: boolean) {
    this.loopEnabled = enabled;
    if (this.node) {
      this.node.loop = enabled && this.loopEnd > this.loopStart;
    }
  }

  setPlaybackRate(rate: number) {
    const wasPlaying = this.playing;
    const pos = this.getPosition();
    if (wasPlaying) this.pause();
    this.playbackRate = Math.max(0.5, Math.min(2, rate));
    this.offset = pos;
    if (wasPlaying) this.play();
  }

  disconnect() {
    if (this.node) {
      try { this.node.stop(); } catch { /* ok */ }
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
