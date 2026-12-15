import type { AudioEngine } from './AudioEngine';
import { FileSource } from './sources/FileSource';
import { computePeaks } from './peaks';
import { analyzeBpm } from './analyzer';
import { saveTrackData, getTrackData } from './db';
import { resolveYouTube, fetchYouTubeAudioBuffer } from './youtubeClient';
import { useDeckStore, type DeckId, CUE_COUNT } from '../store/deckStore';

export async function loadYouTubeToDeck(
  engine: AudioEngine,
  url: string,
  deck: DeckId,
  onProgress?: (status: string) => void
): Promise<{ title: string; duration: number }> {
  const setDeck = useDeckStore.getState().setDeck;

  onProgress?.('Resolving URL…');
  const info = await resolveYouTube(url);

  onProgress?.(`Downloading "${info.title}"…`);
  const buffer = await fetchYouTubeAudioBuffer(engine.context, info.streamUrl);

  onProgress?.('Decoding & analyzing…');
  const source = new FileSource(engine.context, buffer);
  engine.loadSource(deck, source);

  const peaks = computePeaks(buffer);
  const fp = `youtube:${info.title}|${Math.round(info.duration)}`;
  const saved = await getTrackData(fp);

  setDeck(deck, {
    peaks,
    duration: buffer.duration,
    playing: false,
    sourceKind: 'file',
    cues: saved?.cues ?? Array(CUE_COUNT).fill(null),
    loopEnabled: false,
    loopStart: 0,
    loopEnd: 0,
    tempo: 1,
    bpm: saved?.bpm ?? 0,
    fingerprint: fp,
    zoom: 1,
    echo: 0, reverb: 0, flanger: 0,
  });

  if (!saved?.bpm) {
    const result = await analyzeBpm(buffer);
    if (result.bpm > 0) {
      setDeck(deck, { bpm: result.bpm });
      await saveTrackData(fp, { bpm: result.bpm });
    }
  }

  onProgress?.(`Loaded: ${info.title}`);
  return { title: info.title, duration: buffer.duration };
}
