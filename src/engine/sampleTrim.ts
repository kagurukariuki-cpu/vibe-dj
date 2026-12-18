export function trimBuffer(buffer: AudioBuffer, maxDur = 3.0): AudioBuffer {
  const sr = buffer.sampleRate;
  const ch0 = buffer.getChannelData(0);

  let start = 0;
  const scanLimit = Math.min(ch0.length, sr * 20);
  for (let i = 0; i < scanLimit; i++) {
    if (Math.abs(ch0[i]) > 0.02) {
      start = Math.max(0, i - Math.floor(sr * 0.03));
      break;
    }
  }

  const startSamples = Math.floor(start);
  const length = Math.min(buffer.length - startSamples, Math.floor(maxDur * sr));
  if (length <= 0) return buffer;

  const out = new AudioBuffer({
    length,
    numberOfChannels: buffer.numberOfChannels,
    sampleRate: sr,
  });

  const fadeLen = Math.min(Math.floor(sr * 0.008), Math.floor(length / 8));
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const src = buffer.getChannelData(c);
    const dst = out.getChannelData(c);
    dst.set(src.subarray(startSamples, startSamples + length));
    for (let i = 0; i < fadeLen; i++) {
      const f = i / fadeLen;
      dst[i] *= f;
      dst[length - 1 - i] *= f;
    }
  }
  return out;
}
