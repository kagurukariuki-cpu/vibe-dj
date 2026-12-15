class WavRecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.recording = false;
    this.chunks = [];
    this.port.onmessage = (e) => {
      if (e.data === 'start') { this.recording = true; this.chunks = []; }
      if (e.data === 'stop') {
        this.recording = false;
        this.port.postMessage({ chunks: this.chunks });
        this.chunks = [];
      }
    };
  }
  process(inputs) {
    const input = inputs[0];
    if (this.recording && input && input[0]) {
      const ch = input[0];
      const copy = new Float32Array(ch.length);
      copy.set(ch);
      this.chunks.push(copy);
    }
    return true;
  }
}
registerProcessor('wav-recorder-processor', WavRecorderProcessor);
