import { useEffect, useRef, useState } from 'react';
import {
  searchYouTube,
  pingServer,
  extractYouTubeId,
  type YouTubeSearchResult,
} from '../engine/youtubeClient';
import { loadYouTubeToDeck } from '../engine/youtubeLoader';
import { useDeckStore, type DeckId } from '../store/deckStore';
import type { AudioEngine } from '../engine/AudioEngine';

interface Props {
  engineRef: React.RefObject<AudioEngine | null>;
}

function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function YouTubeSearch({ engineRef }: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<YouTubeSearchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [showResults, setShowResults] = useState(false);
  const [serverOk, setServerOk] = useState<boolean | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    pingServer().then(setServerOk);
  }, []);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowResults(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const handleSearch = async () => {
    if (!query.trim() || busy) return;
    setBusy(true);
    setShowResults(true);
    setStatus('');
    try {
      const data = await searchYouTube(query.trim());
      setResults(data);
      if (data.length === 0) setStatus('No results');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatus(`Search failed: ${msg}`);
      if (msg.includes('fetch') || serverOk === false) {
        alert('Local server not reachable.\n\nStart it with:  npm run server\nOr:  npm run dev:full');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLoad = async (video: YouTubeSearchResult, deck: DeckId) => {
    const engine = engineRef.current;
    if (!engine) return;
    const videoId = video.videoId || extractYouTubeId(video.url);

    // Show video immediately like YouDJ while audio downloads/decodes
    if (videoId) {
      useDeckStore.getState().setDeck(deck, {
        youtubeVideoId: videoId,
        sourceKind: 'youtube-embed',
      });
    }

    setLoading(true);
    try {
      await loadYouTubeToDeck(engine, video.url, deck, (s) => setStatus(s));

      if (videoId) {
        useDeckStore.getState().setDeck(deck, {
          youtubeVideoId: videoId,
          sourceKind: 'youtube-embed',
        });
      }

      setShowResults(false);
      setQuery('');
      setResults([]);
      setStatus('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatus(`Load failed: ${msg}`);
      alert('Load failed: ' + msg + '\n\nSome videos (age-restricted, live, region-locked) are blocked by YouTube.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="yt-search" ref={wrapperRef}>
      <div className="yt-search-form">
        <span className="yt-search-icon">🔍</span>
        <input
          className="yt-search-input"
          placeholder="Search YouTube or paste a URL…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleSearch(); }}
          onFocus={() => results.length > 0 && setShowResults(true)}
          disabled={loading}
        />
        <button
          className="yt-search-button"
          onClick={handleSearch}
          disabled={busy || loading || !query.trim()}
        >
          {busy ? 'Searching…' : 'Search'}
        </button>
      </div>

      {loading && status && (
        <div className="yt-search-status">
          <span className="spinner" />
          {status}
        </div>
      )}

      {showResults && (results.length > 0 || busy) && (
        <div className="yt-search-results">
          {busy && <div className="yt-search-loading">Searching…</div>}
          {results.map((v, i) => (
            <div key={`${v.url}-${i}`} className="yt-search-result">
              {v.thumbnail && (
                <img className="yt-result-thumb" src={v.thumbnail} alt="" loading="lazy" />
              )}
              <div className="yt-result-info">
                <div className="yt-result-title">{v.title}</div>
                <div className="yt-result-meta">
                  {v.channel ?? 'YouTube'} · {fmtDuration(v.duration)}
                </div>
              </div>
              <div className="yt-result-actions">
                <button
                  onClick={() => handleLoad(v, 'A')}
                  disabled={loading}
                  title="Load into Deck A"
                >
                  → A
                </button>
                <button
                  onClick={() => handleLoad(v, 'B')}
                  disabled={loading}
                  title="Load into Deck B"
                >
                  → B
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
