import type { BpmResult } from './bpm';

let worker: Worker | null = null;
let nextId = 1;
const pending = new Map<number, (result: BpmResult) => void>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./workers/bpmWorker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (e: MessageEvent) => {
      const { id, result } = e.data;
      const cb = pending.get(id);
      if (cb && result) cb(result);
      pending.delete(id);
    };
  }
  return worker;
}

export function analyzeBpm(buffer: AudioBuffer): Promise<BpmResult> {
  return new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, resolve);
    const samples = buffer.getChannelData(0).slice();
    getWorker().postMessage(
      { id, samples, sampleRate: buffer.sampleRate },
      [samples.buffer]
    );
  });
}
