import { useEffect, useMemo, useState } from 'react';
import {
  searchYouTube,
  extractYouTubeId,
  pingServer,
  type YouTubeSearchResult,
} from '../engine/youtubeClient';
import { loadYouTubeToDeck } from '../engine/youtubeLoader';
import { useDeckStore, type DeckId } from '../store/deckStore';
import { useLibraryStore, type LibraryTrack } from '../store/libraryStore';
import { usePlaylistStore } from '../store/playlistStore';
import { SamplePads } from './SamplePads';
import type { AudioEngine } from '../engine/AudioEngine';
import type { Sampler } from '../engine/Sampler';

interface Props {
  onLoad: (track: LibraryTrack, deck: DeckId, autoPlay?: boolean) => void | Promise<void>;
  engineRef: React.RefObject<AudioEngine | null>;
  samplerRef: React.RefObject<Sampler | null>;
}

type SourceTab = 'show' | 'youtube' | 'local' | 'favorites' | 'queue' | 'sampler';

interface ShowTrack {
  key: string;
  title: string;
  artist: string;
  bpm: number;
  duration: number;
  source: 'youtube' | 'local' | 'deck';
  url?: string;
  videoId?: string;
  thumbnail?: string;
  localTrack?: LibraryTrack;
}

const GENRES = ['All', 'Dance', 'EDM', 'House', 'Techno', 'Hip-Hop', 'Afrobeat', 'Remix', 'Local'];

function fmtDur(sec: number): string {
  if (!sec || !isFinite(sec)) return '--:--';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function parseFingerprintTitle(fp: string | null): string {
  if (!fp) return '';
  if (fp.startsWith('youtube:')) {
    const body = fp.slice('youtube:'.length);
    const idx = body.lastIndexOf('|');
    return idx > 0 ? body.slice(0, idx) : body;
  }
  return fp;
}

export function ShowSources({ onLoad, engineRef, samplerRef }: Props) {
  const [source, setSource] = useState<SourceTab>('show');
  const [genre, setGenre] = useState('All');
  const [query, setQuery] = useState('');
  const [ytResults, setYtResults] = useState<YouTubeSearchResult[]>([]);
  const [recentYt, setRecentYt] = useState<YouTubeSearchResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [view, setView] = useState<'list' | 'grid'>('list');
  const [favorites, setFavorites] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('vibe.favorites') || '{}');
    } catch {
      return {};
    }
  });
  const [serverOk, setServerOk] = useState<boolean | null>(null);
  const [automixOn, setAutomixOn] = useState(false);

  const deckA = useDeckStore((s) => s.decks.A);
  const deckB = useDeckStore((s) => s.decks.B);
  const setDeck = useDeckStore((s) => s.setDeck);
  const setAutomixing = useDeckStore((s) => s.setAutomixing);

  const localTracks: LibraryTrack[] = (useLibraryStore as any)((s: any) => s.tracks ?? []) || [];
  const playlistItems: any[] = (usePlaylistStore as any)((s: any) => s.items ?? s.tracks ?? s.playlist ?? []) || [];

  useEffect(() => {
    pingServer().then(setServerOk);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('vibe.favorites', JSON.stringify(favorites));
    } catch {}
  }, [favorites]);

  const handleSearch = async (override?: string) => {
    const q = (override ?? query).trim();
    if (!q || busy) return;

    if (/^https?:\/\//i.test(q) || /youtu\.?be/i.test(q) || /^[a-zA-Z0-9_-]{11}$/.test(q)) {
      const vid = extractYouTubeId(q);
      await handleLoadYouTube({ url: q, title: q, duration: 0, videoId: vid ?? undefined }, 'A', true);
      setQuery('');
      return;
    }

    setBusy(true);
    setStatus('Searching online music…');
    setSource('youtube');
    try {
      const data = await searchYouTube(q);
      setYtResults(data);
      if (data.length === 0) setStatus('No results found');
      else setStatus('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatus(`Search failed: ${msg}`);
    } finally {
      setBusy(false);
    }
  };

  const handleLoadYouTube = async (
    video: { url: string; title: string; duration?: number; videoId?: string },
    deck: DeckId,
    autoPlay = false
  ) => {
    const engine = engineRef.current;
    if (!engine) return;
    const videoId = video.videoId || extractYouTubeId(video.url);
    if (videoId) {
      setDeck(deck, { youtubeVideoId: videoId, sourceKind: 'youtube-embed' });
    }
    setLoading(true);
    setStatus(`Loading: ${video.title || video.url}…`);
    try {
      await loadYouTubeToDeck(engine, video.url, deck, (s) => setStatus(s));
      if (videoId) {
        setDeck(deck, { youtubeVideoId: videoId, sourceKind: 'youtube-embed' });
      }
      if (autoPlay) {
        setDeck(deck, { playing: true });
      }
      setRecentYt((prev) => {
        const exists = prev.some((r) => r.url === video.url);
        return exists
          ? prev
          : [
              {
                url: video.url,
                title: video.title || 'YouTube Track',
                duration: video.duration || 0,
                videoId,
                channel: 'YouTube',
              },
              ...prev,
            ].slice(0, 12);
      });
      setStatus('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatus(`Load failed: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  const showTracks: ShowTrack[] = useMemo(() => {
    const list: ShowTrack[] = [];
    const seen = new Set<string>();

    const addDeck = (id: DeckId, d: typeof deckA) => {
      if (!d.fingerprint && !d.youtubeVideoId) return;
      const title =
        parseFingerprintTitle(d.fingerprint) ||
        (d.youtubeVideoId ? `YouTube (${d.youtubeVideoId})` : `Deck ${id} Track`);
      const key = `deck-${id}-${d.fingerprint || d.youtubeVideoId}`;
      if (seen.has(key)) return;
      seen.add(key);
      list.push({
        key,
        title,
        artist: `Deck ${id} · Loaded`,
        bpm: d.bpm,
        duration: d.duration,
        source: d.youtubeVideoId ? 'youtube' : 'local',
        videoId: d.youtubeVideoId ?? undefined,
      });
    };
    addDeck('A', deckA);
    addDeck('B', deckB);

    [...recentYt, ...ytResults].forEach((v, idx) => {
      const key = `yt-${v.videoId || v.url}-${idx}`;
      if (seen.has(key)) return;
      seen.add(key);
      list.push({
        key,
        title: v.title,
        artist: v.channel || 'YouTube',
        bpm: 0,
        duration: v.duration,
        source: 'youtube',
        url: v.url,
        videoId: v.videoId || extractYouTubeId(v.url) || undefined,
        thumbnail: v.thumbnail,
      });
    });

    return list;
  }, [deckA, deckB, recentYt, ytResults]);

  const localShowTracks: ShowTrack[] = useMemo(() => {
    return localTracks.map((t, i) => ({
      key: `local-${t.id || i}`,
      title: t.name || `Track ${i + 1}`,
      artist: 'Local Library',
      bpm: t.bpm || 0,
      duration: (t as any).duration || 0,
      source: 'local',
      localTrack: t,
    }));
  }, [localTracks]);

  const currentList: ShowTrack[] = useMemo(() => {
    let base: ShowTrack[];
    if (source === 'show') base = showTracks;
    else if (source === 'youtube') {
      base = ytResults.map((v, i) => ({
        key: `ytres-${v.videoId || v.url}-${i}`,
        title: v.title,
        artist: v.channel || 'YouTube',
        bpm: 0,
        duration: v.duration,
        source: 'youtube',
        url: v.url,
        videoId: v.videoId || extractYouTubeId(v.url) || undefined,
        thumbnail: v.thumbnail,
      }));
    } else if (source === 'local') base = localShowTracks;
    else if (source === 'favorites') base = [...showTracks, ...localShowTracks].filter((t) => favorites[t.key]);
    else {
      base = playlistItems.map((p, i) => ({
        key: `pl-${p.id || i}`,
        title: p.name || p.title || `Queue ${i + 1}`,
        artist: 'Playlist / Queue',
        bpm: p.bpm || 0,
        duration: p.duration || 0,
        source: 'local',
        localTrack: p.track || p,
      }));
    }

    if (genre !== 'All' && source !== 'show' && source !== 'sampler') {
      const g = genre.toLowerCase();
      base = base.filter(
        (t) =>
          t.artist.toLowerCase().includes(g) ||
          t.title.toLowerCase().includes(g) ||
          (g === 'local' && t.source === 'local')
      );
    }
    return base;
  }, [source, showTracks, ytResults, localShowTracks, favorites, playlistItems, genre]);

  const loadShowTrack = async (t: ShowTrack, deck: DeckId, autoPlay = false) => {
    if (t.source === 'youtube' && t.url) {
      await handleLoadYouTube(
        { url: t.url, title: t.title, duration: t.duration, videoId: t.videoId },
        deck,
        autoPlay
      );
      return;
    }
    if (t.localTrack) {
      await onLoad(t.localTrack, deck, autoPlay);
      return;
    }
  };

  const handleAutoMixPlaylist = async () => {
    const pool = [...showTracks, ...localShowTracks].filter((t) => t.url || t.localTrack);
    if (pool.length === 0) {
      setStatus('Load or search tracks first — AutoMIX picks from tracks portrayed on the show page.');
      return;
    }
    const next = !automixOn;
    setAutomixOn(next);
    setAutomixing?.(next);
    if (next) {
      const targetDeck: DeckId = deckA.playing ? 'B' : 'A';
      const candidate =
        pool.find((t) => {
          const titleA = parseFingerprintTitle(deckA.fingerprint);
          const titleB = parseFingerprintTitle(deckB.fingerprint);
          return t.title !== titleA && t.title !== titleB;
        }) || pool[0];
      await loadShowTrack(candidate, targetDeck, true);
      setStatus(`AutoMIX playlist armed — picking from ${pool.length} show-page tracks`);
    } else {
      setStatus('');
    }
  };

  const toggleFav = (key: string) => {
    setFavorites((f) => ({ ...f, [key]: !f[key] }));
  };

  const railItems: { id: SourceTab; icon: string; title: string }[] = [
    { id: 'show', icon: '★', title: 'Show Page / Loaded' },
    { id: 'youtube', icon: '▶', title: 'YouTube / Online' },
    { id: 'local', icon: '♫', title: 'Local Files' },
    { id: 'favorites', icon: '♥', title: 'Favorites' },
    { id: 'queue', icon: '▦', title: 'Queue / Playlist' },
    { id: 'sampler', icon: '🥁', title: 'Sample Pads' },
  ];

  const isSampler = source === 'sampler';

  return (
    <div className="show-sources">
      <div className="ys-rail">
        {railItems.map((r) => (
          <button
            key={r.id}
            className={`ys-rail-btn ${source === r.id ? 'active' : ''}`}
            onClick={() => setSource(r.id)}
            title={r.title}
          >
            {r.icon}
          </button>
        ))}
      </div>

      {!isSampler && (
        <div className="ys-genres">
          <div className="ys-genres-title">Music genres :</div>
          <div className="ys-genres-list">
            {GENRES.map((g) => (
              <button
                key={g}
                className={`ys-genre-btn ${genre === g ? 'active' : ''}`}
                onClick={() => setGenre(g)}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="ys-main">
        {isSampler ? (
          <SamplePads engineRef={engineRef} samplerRef={samplerRef} />
        ) : (
          <>
            <div className="ys-top">
              <div className="ys-search-wrap">
                <span className="ys-search-ico">🔍</span>
                <input
                  className="ys-search-input"
                  placeholder="Search for online music or paste YouTube URL…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSearch();
                  }}
                  disabled={busy || loading}
                />
                {query && (
                  <button
                    className="ys-search-clear"
                    onClick={() => {
                      setQuery('');
                      setYtResults([]);
                    }}
                    title="Clear"
                  >
                    ×
                  </button>
                )}
                <button
                  className="ys-search-btn"
                  onClick={() => handleSearch()}
                  disabled={busy || loading || !query.trim()}
                >
                  {busy ? '…' : 'SEARCH'}
                </button>
              </div>

              <div className="ys-tools">
                <button
                  className={`ys-tool-btn ${view === 'list' ? 'active' : ''}`}
                  onClick={() => setView('list')}
                  title="List view"
                >
                  ☰
                </button>
                <button
                  className={`ys-tool-btn ${view === 'grid' ? 'active' : ''}`}
                  onClick={() => setView('grid')}
                  title="Grid view"
                >
                  ▦
                </button>
                <button
                  className={`ys-automix-btn ${automixOn ? 'active' : ''}`}
                  onClick={handleAutoMixPlaylist}
                  title="AutoMIX playlist — pick from tracks portrayed on the show page"
                >
                  AutoMIX playlist
                </button>
              </div>
            </div>

            {(status || loading) && (
              <div className="ys-status-bar">
                {loading ? <span className="ys-spinner" /> : null}
                <span>{status || 'Working…'}</span>
              </div>
            )}

            <div className={`ys-content ${view}`}>
              {currentList.length === 0 ? (
                <div className="ys-empty">
                  {source === 'youtube'
                    ? serverOk === false
                      ? 'Start the helper server with npm run server (or npm run dev:full) to search YouTube.'
                      : 'Type a song name or paste a YouTube URL above and press Search.'
                    : source === 'local'
                    ? 'Click Add Folder / Add Files in Local to import music.'
                    : 'Load a track from YouTube or Local — it will appear here on the show page.'}
                </div>
              ) : view === 'grid' ? (
                <div className="ys-grid">
                  {currentList.map((t) => (
                    <div key={t.key} className="ys-card">
                      <div className="ys-card-thumb">
                        {t.thumbnail ? (
                          <img src={t.thumbnail} alt="" />
                        ) : (
                          <span className="ys-card-badge">
                            {t.source === 'youtube' ? 'YT' : 'LOCAL'}
                          </span>
                        )}
                      </div>
                      <div className="ys-card-title" title={t.title}>
                        {t.title}
                      </div>
                      <div className="ys-card-artist">{t.artist}</div>
                      <div className="ys-card-meta">
                        <span>{t.bpm ? `${t.bpm.toFixed(0)} BPM` : '--'}</span>
                        <span>{fmtDur(t.duration)}</span>
                      </div>
                      <div className="ys-card-actions">
                        <button onClick={() => loadShowTrack(t, 'A', true)} title="Load & play Deck A">
                          ▶ A
                        </button>
                        <button onClick={() => loadShowTrack(t, 'B', true)} title="Load & play Deck B">
                          ▶ B
                        </button>
                        <button
                          className={favorites[t.key] ? 'fav' : ''}
                          onClick={() => toggleFav(t.key)}
                          title="Favorite"
                        >
                          ♥
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="ys-list">
                  <div className="ys-list-head">
                    <span className="col-play">PLAY</span>
                    <span className="col-artist">ARTIST / SOURCE</span>
                    <span className="col-title">TITLE</span>
                    <span className="col-bpm">BPM</span>
                    <span className="col-dur">TIME</span>
                    <span className="col-link">LINK</span>
                    <span className="col-fav">♥</span>
                  </div>
                  {currentList.map((t) => (
                    <div key={t.key} className="ys-row">
                      <div className="col-play">
                        <button
                          className="ys-play-deck"
                          onClick={() => loadShowTrack(t, 'A', true)}
                          title="Send to Deck A and play"
                        >
                          ▶ A
                        </button>
                        <button
                          className="ys-play-deck"
                          onClick={() => loadShowTrack(t, 'B', true)}
                          title="Send to Deck B and play"
                        >
                          ▶ B
                        </button>
                      </div>
                      <div className="col-artist" title={t.artist}>
                        {t.artist}
                      </div>
                      <div className="col-title" title={t.title}>
                        {t.title}
                      </div>
                      <div className="col-bpm">{t.bpm ? t.bpm.toFixed(1) : '--'}</div>
                      <div className="col-dur">{fmtDur(t.duration)}</div>
                      <div className="col-link">
                        <span className={`ys-link-badge ${t.source === 'youtube' ? 'yt' : 'local'}`}>
                          {t.source === 'youtube' ? 'LINK' : 'LOCAL'}
                        </span>
                      </div>
                      <div className="col-fav">
                        <button
                          className={`ys-fav-btn ${favorites[t.key] ? 'active' : ''}`}
                          onClick={() => toggleFav(t.key)}
                          title="Favorite"
                        >
                          ♥
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
