export interface BpmResult {
  bpm: number;
  confidence: number;
  firstBeat: number;
}

export function detectBpm(samples: Float32Array, sampleRate: number): BpmResult {
  const targetSR = 11025;
  const ratio = Math.max(1, Math.floor(sampleRate / targetSR));
  const downsampled = new Float32Array(Math.floor(samples.length / ratio));
  for (let i = 0; i < downsampled.length; i++) {
    downsampled[i] = samples[i * ratio];
  }

  const frameSize = 1024;
  const hopSize = 512;
  const frameCount = Math.floor((downsampled.length - frameSize) / hopSize);
  if (frameCount < 10) return { bpm: 0, confidence: 0, firstBeat: 0 };

  const energy = new Float32Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    const start = i * hopSize;
    for (let j = 0; j < frameSize; j++) {
      sum += downsampled[start + j] * downsampled[start + j];
    }
    energy[i] = Math.sqrt(sum / frameSize);
  }

  const onset = new Float32Array(frameCount);
  for (let i = 1; i < frameCount; i++) {
    onset[i] = Math.max(0, energy[i] - energy[i - 1]);
  }

  const minBpm = 60;
  const maxBpm = 180;
  const frameRate = targetSR / hopSize;
  const minLag = Math.floor((60 / maxBpm) * frameRate);
  const maxLag = Math.floor((60 / minBpm) * frameRate);

  let bestLag = minLag;
  let bestScore = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let score = 0;
    for (let i = 0; i < onset.length - lag; i++) {
      score += onset[i] * onset[i + lag];
    }
    if (score > bestScore) {
      bestScore = score;
      bestLag = lag;
    }
  }

  const bpm = (60 * frameRate) / bestLag;
  const confidence = Math.min(1, bestScore / (onset.length * 0.1));
  return { bpm, confidence, firstBeat: 0 };
}
