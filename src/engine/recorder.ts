export interface RecordingResult {
  blob: Blob;
  filename: string;
  duration: number;
}

function writeWavHeader(
  view: DataView,
  dataLength: number,
  sampleRate: number,
  channels: number
) {
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataLength, true);
}

export class Recorder {
  private ctx: AudioContext;
  private source: AudioNode;
  private node: AudioWorkletNode | null = null;
  private ready: Promise<void>;
  private recording = false;
  private startedAt = 0;

  constructor(ctx: AudioContext, source: AudioNode) {
    this.ctx = ctx;
    this.source = source;
    this.ready = ctx.audioWorklet.addModule('/wav-recorder-worklet.js');
  }

  isRecording() { return this.recording; }

  async start() {
    await this.ready;
    if (this.recording) return;
    this.node = new AudioWorkletNode(this.ctx, 'wav-recorder-processor', {
      numberOfInputs: 1,
      numberOfOutputs: 0,
      channelCount: 2,
    });
    this.source.connect(this.node);
    this.node.port.postMessage('start');
    this.startedAt = performance.now();
    this.recording = true;
  }

  stop(): Promise<RecordingResult> {
    return new Promise((resolve, reject) => {
      if (!this.node || !this.recording) return reject(new Error('not recording'));
      const duration = (performance.now() - this.startedAt) / 1000;
      this.recording = false;
      this.node.port.onmessage = (e) => {
        const chunks: Float32Array[] = e.data.chunks;
        this.source.disconnect(this.node!);
        this.node = null;
        resolve(this.buildWav(chunks, duration));
      };
      this.node.port.postMessage('stop');
    });
  }

  private buildWav(chunks: Float32Array[], duration: number): RecordingResult {
    let total = 0;
    for (const c of chunks) total += c.length;
    const sr = this.ctx.sampleRate;
    const buffer = new ArrayBuffer(44 + total * 2);
    const view = new DataView(buffer);
    writeWavHeader(view, total * 2, sr, 1);
    let offset = 44;
    for (const c of chunks) {
      for (let i = 0; i < c.length; i++) {
        const s = Math.max(-1, Math.min(1, c[i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        offset += 2;
      }
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    return {
      blob: new Blob([buffer], { type: 'audio/wav' }),
      filename: `vibe-dj-${stamp}.wav`,
      duration,
    };
  }

  dispose() {
    if (this.node) { try { this.source.disconnect(this.node); } catch { /* ok */ } }
    this.node = null;
    this.recording = false;
  }
}
