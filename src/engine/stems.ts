import * as ort from 'onnxruntime-web';

export type StemName = 'drums' | 'bass' | 'other' | 'vocals';

export interface StemResult {
  drums: AudioBuffer;
  bass: AudioBuffer;
  other: AudioBuffer;
  vocals: AudioBuffer;
}

let sessionPromise: Promise<ort.InferenceSession> | null = null;

const MODEL_URL = '/models/htdemucs_4stem.onnx';

function getSession(): Promise<ort.InferenceSession> {
  if (!sessionPromise) {
    ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.19.0/dist/';
    sessionPromise = ort.InferenceSession.create(MODEL_URL, {
      executionProviders: ['webgpu', 'wasm'],
      graphOptimizationLevel: 'all',
    });
  }
  return sessionPromise;
}

export async function separateStems(
  buffer: AudioBuffer,
  onProgress?: (p: number) => void
): Promise<StemResult> {
  const session = await getSession();

  // Demucs expects [1, 2, T] stereo float32
  const channels = Math.min(2, buffer.numberOfChannels);
  const length = buffer.length;
  const input = new Float32Array(2 * length);
  for (let c = 0; c < channels; c++) {
    input.set(buffer.getChannelData(c), c * length);
  }
  if (channels === 1) {
    input.set(buffer.getChannelData(0), length);
  }

  const tensor = new ort.Tensor('float32', input, [1, 2, length]);
  onProgress?.(0.1);

  const outputs = await session.run({ mix: tensor });
  onProgress?.(0.8);

  const names: StemName[] = ['drums', 'bass', 'other', 'vocals'];
  const result: Partial<StemResult> = {};

  for (const name of names) {
    const out = outputs[name];
    if (!out) continue;
    const data = out.data as Float32Array;
    const stemBuf = new AudioBuffer({
      length,
      numberOfChannels: 2,
      sampleRate: buffer.sampleRate,
    });
    stemBuf.copyToChannel(data.subarray(0, length), 0);
    stemBuf.copyToChannel(data.subarray(length, 2 * length), 1);
    result[name] = stemBuf;
  }

  onProgress?.(1);
  if (!result.drums || !result.bass || !result.other || !result.vocals) {
    throw new Error('Stem model did not return all four stems');
  }
  return result as StemResult;
}
