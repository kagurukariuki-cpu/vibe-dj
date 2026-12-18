import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from './engine/AudioEngine';
import { Sampler } from './engine/Sampler';
import { FileSource } from './engine/sources/FileSource';
import { computePeaks } from './engine/peaks';
import { analyzeBpm } from './engine/analyzer';
import { getTrackData, saveTrackData } from './engine/db';
import { bus } from './engine/ControlBus';
import { Deck } from './ui/Deck';
import { Mixer } from './ui/Mixer';
import { Recorder } from './ui/Recorder';
import { MidiPanel } from './ui/MidiPanel';
import { MasterWaveform } from './ui/MasterWaveform';
import { ShowSources } from './ui/ShowSources';
import { StatusHud } from './ui/StatusHud';
import { ShortcutsOverlay } from './ui/ShortcutsOverlay';
import { useDeckStore, type DeckId, CUE_COUNT } from './store/deckStore';
import { useLibraryStore, type LibraryTrack } from './store/libraryStore';
import { usePlaylistStore } from './store/playlistStore';
import { useUiStore } from './store/uiStore';
import './App.css';

function computeRms(buffer: AudioBuffer): number {
  try {
    const ch = buffer.getChannelData(0);
    const len = ch.length;
    if (!len) return 0;
    const step = Math.max(1, Math.floor(len / 60000));
    let sum = 0;
    let count = 0;
    for (let i = 0; i < len; i += step) {
      const v = ch[i];
      sum += v * v;
      count++;
    }
    return Math.sqrt(sum / Math.max(1, count));
  } catch {
    return 0;
  }
}

function App() {
  const engineRef = useRef<AudioEngine | null>(null);
  const samplerRef = useRef<Sampler | null>(null);
  const setDeck = useDeckStore((s) => s.setDeck);
  const advancingRef = useRef(false);

  const [topPct, setTopPct] = useState(52);
  const appRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const mobileSourcesOpen = useUiStore((s) => s.mobileSourcesOpen);
  const setMobileSourcesOpen = useUiStore((s) => s.setMobileSourcesOpen);

  const fpA = useDeckStore((s) => s.decks.A.fingerprint);
  const vidA = useDeckStore((s) => s.decks.A.youtubeVideoId);
  const fpB = useDeckStore((s) => s.decks.B.fingerprint);
  const vidB = useDeckStore((s) => s.decks.B.youtubeVideoId);

  useEffect(() => {
    const engine = new AudioEngine();
    engineRef.current = engine;
    (window as any).__vibeEngine = engine;

    const eAny = engine as any;
    const masterNode =
      eAny.masterGain ||
      eAny.masterBus ||
      eAny.masterNode ||
      eAny.master ||
      eAny.masterOut ||
      null;
    const sampler = new Sampler(engine.context, masterNode ?? engine.context.destination);
    samplerRef.current = sampler;
    (window as any).__vibeSampler = sampler;

    return () => {
      sampler.stopAll();
      engine.context.close();
      delete (window as any).__vibeEngine;
      delete (window as any).__vibeSampler;
    };
  }, []);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 860) setMobileSourcesOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSourcesOpen(false);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKey);
    };
  }, [setMobileSourcesOpen]);

  useEffect(() => {
    if (mobileSourcesOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileSourcesOpen]);

  useEffect(() => {
    if (!mobileSourcesOpen) return;
    setMobileSourcesOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fpA, vidA, fpB, vidB]);

  const onSplitDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = true;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const updateSplitFromPointer = (clientY: number) => {
    const app = appRef.current;
    if (!app) return;
    const decksRow = app.querySelector('.decks-row') as HTMLElement | null;
    const bottomBar = app.querySelector('.bottom-bar') as HTMLElement | null;
    if (!decksRow || !bottomBar) return;
    const decksTop = decksRow.getBoundingClientRect().top;
    const bottomBottom = bottomBar.getBoundingClientRect().bottom;
    const usable = bottomBottom - decksTop - 6;
    if (usable <= 0) return;
    const rel = clientY - decksTop;
    const pct = (rel / usable) * 100;
    setTopPct(Math.max(30, Math.min(72, pct)));
  };

  const onSplitMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updateSplitFromPointer(e.clientY);
  };

  const onSplitUp = (e: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch {}
  };

  const loadTrackToDeck = useCallback(
    async (track: LibraryTrack, deck: DeckId, autoPlay = false) => {
      const engine = engineRef.current;
      if (!engine) return;
      try {
        const arrayBuffer = await track.file.arrayBuffer();
        const buffer = await engine.context.decodeAudioData(arrayBuffer);
        const source = new FileSource(engine.context, buffer);
        engine.loadSource(deck, source);

        const peaks = computePeaks(buffer);
        const saved = await getTrackData(track.fingerprint);

        let gain = 1;
        const autoGainOn = useDeckStore.getState().autoGain;
        if (autoGainOn) {
          const rms = computeRms(buffer);
          if (rms > 0.0005) {
            gain = Math.max(0.5, Math.min(1.6, 0.16 / rms));
            gain = Math.round(gain * 100) / 100;
          }
        }

        setDeck(deck, {
          peaks,
          duration: buffer.duration,
          playing: autoPlay,
          sourceKind: 'file',
          youtubeVideoId: null,
          ytPosition: 0,
          gain,
          cues: saved?.cues ?? Array(CUE_COUNT).fill(null),
          loopEnabled: false,
          loopStart: 0,
          loopEnd: 0,
          tempo: 1,
          bpm: saved?.bpm ?? 0,
          fingerprint: track.fingerprint,
          zoom: 1,
          echo: 0,
          reverb: 0,
          flanger: 0,
        });

        if (gain !== 1) bus.emit('deck.gain', { deck, value: gain });

        if (autoPlay) bus.emit('deck.play', { deck });

        if (!saved?.bpm) {
          const result = await analyzeBpm(buffer);
          if (result.bpm > 0) {
            setDeck(deck, { bpm: result.bpm });
            await saveTrackData(track.fingerprint, { bpm: result.bpm });
            useLibraryStore.getState().updateBpm(track.id, result.bpm);
          }
        } else {
          useLibraryStore.getState().updateBpm(track.id, saved.bpm);
        }
      } catch (err) {
        console.error('Failed to load track:', err);
        alert(`Could not decode ${track.name}`);
        setDeck(deck, { playing: false });
      }
    },
    [setDeck]
  );

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.target instanceof HTMLTextAreaElement) return;
      if (e.target instanceof HTMLSelectElement) return;
      const key = e.key.toLowerCase();

      if (e.key === '?') {
        e.preventDefault();
        setHelpOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        setHelpOpen(false);
        return;
      }

      const store = useDeckStore.getState();

      if (key === ' ') {
        e.preventDefault();
        const next = !store.decks.A.playing;
        store.setDeck('A', { playing: next });
        bus.emit(next ? 'deck.play' : 'deck.pause', { deck: 'A' });
      } else if (key === 'enter') {
        e.preventDefault();
        const next = !store.decks.B.playing;
        store.setDeck('B', { playing: next });
        bus.emit(next ? 'deck.play' : 'deck.pause', { deck: 'B' });
      } else if (key === 'l') {
        const deck: DeckId = e.shiftKey ? 'B' : 'A';
        const next = !store.decks[deck].loopEnabled;
        store.setDeck(deck, { loopEnabled: next });
        bus.emit('deck.loop.enabled', { deck, enabled: next });
      } else if (key >= '1' && key <= '8') {
        const idx = parseInt(key, 10) - 1;
        const deck: DeckId = e.shiftKey ? 'B' : 'A';
        const cue = store.decks[deck].cues[idx];
        if (cue !== null) engineRef.current?.seekDeck(deck, cue);
      }
    };
    window.addEventListener('keydown', handleKey);

    const offCue = bus.on('midi.cue', ({ deck, time }: { deck: DeckId; time: number }) => {
      engineRef.current?.seekDeck(deck, time);
    });
    const offTransport = bus.on('midi.transport', ({ deck }: { deck: DeckId }) => {
      const store = useDeckStore.getState();
      const next = !store.decks[deck].playing;
      store.setDeck(deck, { playing: next });
      bus.emit(next ? 'deck.play' : 'deck.pause', { deck });
    });

    return () => {
      window.removeEventListener('keydown', handleKey);
      offCue();
      offTransport();
    };
  }, []);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const engine = engineRef.current;
      const store = useDeckStore.getState();
      const pl = usePlaylistStore.getState();
      const deckA = store.decks.A;
      if (
        engine &&
        deckA.playing &&
        deckA.duration > 0 &&
        deckA.sourceKind === 'file' &&
        pl.autoAdvance &&
        !advancingRef.current
      ) {
        const pos = engine.getDeckPosition('A');
        if (pos >= deckA.duration - 0.25) {
          advancingRef.current = true;
          const track = pl.next();
          if (track) {
            loadTrackToDeck(track, 'A', true).finally(() => {
              advancingRef.current = false;
            });
          } else {
            store.setDeck('A', { playing: false });
            bus.emit('deck.pause', { deck: 'A' });
            advancingRef.current = false;
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [loadTrackToDeck]);

  return (
    <div
      className="app"
      ref={appRef}
      style={{ ['--top-fr' as any]: `${topPct}fr`, ['--bot-fr' as any]: `${100 - topPct}fr` }}
    >
      <div className="top-bar">
        <div className="logo">
          VIBE<b>DJ</b>
        </div>
        <div className="top-center-tools">
          <Recorder engineRef={engineRef} />
          <MidiPanel />
        </div>
        <StatusHud onHelp={() => setHelpOpen(true)} />
      </div>

      <MasterWaveform engineRef={engineRef} />

      <div className="decks-row">
        <Deck deck="A" label="A" engineRef={engineRef} otherDeck="B" />
        <Mixer />
        <Deck deck="B" label="B" engineRef={engineRef} otherDeck="A" />
      </div>

      <div
        className="v-splitter"
        onPointerDown={onSplitDown}
        onPointerMove={onSplitMove}
        onPointerUp={onSplitUp}
        onPointerCancel={onSplitUp}
        onDoubleClick={() => setTopPct(52)}
        title="Drag to resize Decks / Sources — double-click to reset"
      >
        <span className="v-splitter-grip" />
      </div>

      <div className={`bottom-bar show-sources-bar${mobileSourcesOpen ? ' mobile-open' : ''}`}>
        <div className="mobile-sources-bar">
          <span className="mobile-sources-title">MUSIC LIBRARY</span>
          <button
            type="button"
            className="mobile-sources-close"
            onClick={() => setMobileSourcesOpen(false)}
          >
            ✕ CLOSE
          </button>
        </div>
        <ShowSources onLoad={loadTrackToDeck} engineRef={engineRef} samplerRef={samplerRef} />
      </div>

      {helpOpen && <ShortcutsOverlay onClose={() => setHelpOpen(false)} />}
    </div>
  );
}

export default App;
