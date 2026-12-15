import { useEffect, useState } from 'react';
import { useDeckStore, type DeckId, CUE_COUNT } from '../store/deckStore';
import { resolveYouTube, fetchYouTubeAudioBuffer, pingServer, extractYouTubeId } from '../engine/youtubeClient';
import { FileSource } from '../engine/sources/FileSource';
import { computePeaks } from '../engine/peaks';
import { analyzeBpm } from '../engine/analyzer';
import { saveTrackData, getTrackData } from '../engine/db';
import { useLibraryStore } from '../store/libraryStore';
import type { AudioEngine } from '../engine/AudioEngine';

interface Props {
  deck: DeckId;
  engineRef: React.RefObject<AudioEngine | null>;
  compact?: boolean;
}

export function YouTubeEmbed({ deck, engineRef, compact }: Props) {
  const setDeck = useDeckStore((s) => s.setDeck);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [serverOk, setServerOk] = useState<boolean | null>(null);

  useEffect(() => {
    pingServer().then(setServerOk);
  }, []);

  const handleLoad = async () => {
    const engine = engineRef.current;
    if (!engine || !url.trim()) return;

    setBusy(true);
    setStatus('Resolving…');

    try {
      const info = await resolveYouTube(url.trim());
      const videoId = info.videoId || extractYouTubeId(url.trim());
      const mins = Math.floor(info.duration / 60);
      const secs = Math.floor(info.duration % 60);
      setStatus(`Downloading: ${info.title} (${mins}:${String(secs).padStart(2, '0')})…`);

      const buffer = await fetchYouTubeAudioBuffer(engine.context, info.streamUrl);
      setStatus('Decoding & analyzing…');

      const source = new FileSource(engine.context, buffer);
      engine.loadSource(deck, source);

      const peaks = computePeaks(buffer);
      const fp = `youtube:${info.title}|${Math.round(info.duration)}`;
      const saved = await getTrackData(fp);

      setDeck(deck, {
        peaks,
        duration: buffer.duration,
        playing: false,
        sourceKind: videoId ? 'youtube-embed' : 'file',
        youtubeVideoId: videoId ?? null,
        ytPosition: 0,
        cues: saved?.cues ?? Array(CUE_COUNT).fill(null),
        loopEnabled: false,
        loopStart: 0,
        loopEnd: 0,
        tempo: 1,
        bpm: saved?.bpm ?? 0,
        fingerprint: fp,
        zoom: 1,
        echo: 0,
        reverb: 0,
        flanger: 0,
      });

      if (!saved?.bpm) {
        const result = await analyzeBpm(buffer);
        if (result.bpm > 0) {
          setDeck(deck, { bpm: result.bpm });
          await saveTrackData(fp, { bpm: result.bpm });
        }
      }

      setStatus(`Loaded: ${info.title}`);
      setUrl('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error('YouTube load failed:', err);
      setStatus(`Error: ${msg}`);

      const isNetwork = msg.includes('fetch') || msg.includes('Failed to fetch') || msg.includes('NetworkError');
      if (isNetwork || serverOk === false) {
        alert(
          'Could not reach the local server.\n\n' +
          'Start it in another terminal with:\n' +
          '  npm run server\n\n' +
          'Or use:  npm run dev:full'
        );
      } else {
        alert('YouTube load failed: ' + msg + '\n\nSome videos (age-restricted, region-locked, live) are blocked by YouTube.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`yt-embed${compact ? ' compact' : ''}`}>
      <div className="yt-url-row">
        <input
          type="text"
          placeholder="Paste YouTube URL…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !busy) handleLoad(); }}
          disabled={busy}
        />
        <button onClick={handleLoad} disabled={busy || !url.trim()}>
          {busy ? 'Loading…' : 'Load'}
        </button>
      </div>

      {status && <div className="yt-status">{status}</div>}

      {!compact && !status && (
        <div className="yt-hint">
          {serverOk === false && (
            <p className="small warn">
              ⚠ Local server not running. Start it with <code>npm run server</code> (or use <code>npm run dev:full</code>).
            </p>
          )}
          {serverOk === true && (
            <p className="small ok">
              ✓ Server connected — paste a YouTube URL and hit Load. Full EQ / FX / loops / cues work once loaded.
            </p>
          )}
          {serverOk === null && (
            <p className="small muted">Checking local server…</p>
          )}
          <p className="small muted">
            Audio is downloaded via the local helper server (play-dl), then decoded into an AudioBuffer.
            <br />
            <b>Age-restricted, region-locked, and live streams</b> are blocked by YouTube and won't load.
          </p>
        </div>
      )}
    </div>
  );
}
