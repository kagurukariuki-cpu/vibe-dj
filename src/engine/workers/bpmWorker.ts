import { detectBpm } from '../bpm';

self.onmessage = (e: MessageEvent) => {
  const { samples, sampleRate, id } = e.data;
  try {
    const result = detectBpm(samples, sampleRate);
    self.postMessage({ id, result });
  } catch (err) {
    self.postMessage({ id, error: String(err) });
  }
};
