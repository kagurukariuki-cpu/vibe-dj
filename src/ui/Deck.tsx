import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { bus } from '../engine/ControlBus';
import { useDeckStore, type DeckId, CUE_COUNT } from '../store/deckStore';
import { ScrollingWaveform } from './ScrollingWaveform';
import { SpinDisk } from './SpinDisk';
import { DeckVideo } from './DeckVideo';
import { VerticalFader } from './VerticalFader';
import * as StemsMod from './Stems';
import { useUiStore } from '../store/uiStore';
import type { AudioEngine } from '../engine/AudioEngine';

const StemsComp: any = (StemsMod as any).Stems ?? (StemsMod as any).default ?? null;

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="deck-idle-hint">Stems module error</div>
    ) : (
      this.props.children
    );
  }
}

interface Props {
  deck: DeckId;
  label: string;
  engineRef: React.RefObject<AudioEngine | null>;
  otherDeck: DeckId;
}

function fmtTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function parseTitle(fingerprint: string | null): string {
  if (!fingerprint) return '';
  if (fingerprint.startsWith('youtube:')) {
    const body = fingerprint.slice('youtube:'.length);
    const idx = body.lastIndexOf('|');
    return idx > 0 ? body.slice(0, idx) : body;
  }
  return '';
}

const LOOP_OPTIONS: { beats: number; label: string }[] = [
  { beats: 0.25, label: '¼' },
  { beats: 0.5, label: '½' },
  { beats: 1, label: '1' },
  { beats: 2, label: '2' },
  { beats: 4, label: '4' },
  { beats: 8, label: '8' },
  { beats: 16, label: '16' },
];

const JUMP_OPTIONS = [-8, -4, -2, -1, 1, 2, 4, 8];
const PAD_MODES = ['cue', 'loop', 'jump', 'stems'] as const;

export function Deck({ deck, label, engineRef, otherDeck }: Props) {
  const state = useDeckStore((s) => s.decks[deck]);
  const setDeck = useDeckStore((s) => s.setDeck);
  const masterDeck = useDeckStore((s) => s.masterDeck);
  const setMasterDeck = useDeckStore((s) => s.setMasterDeck);
  const toggleMobileSources = useUiStore((s) => s.toggleMobileSources);

  const [pos, setPos] = useState(0);
  const [showRemaining, setShowRemaining] = useState(false);
  const [beatPulse, setBeatPulse] = useState(0);
  const posRef = useRef(0);
  posRef.current = pos;
  const lastBeatRef = useRef(-1);
  const tapsRef = useRef<number[]>([]);

  const hasTrack = state.duration > 0 || state.peaks !== null;
  const isMaster = masterDeck === deck;

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const p = engineRef.current?.getDeckPosition(deck) ?? 0;
      setPos(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [deck, engineRef]);

  useEffect(() => {
    if (!state.playing || !state.bpm) return;
    let raf = 0;
    const loop = () => {
      const p = engineRef.current?.getDeckPosition(deck) ?? 0;
      const b = Math.floor((p * state.bpm) / 60);
      if (b !== lastBeatRef.current) {
        lastBeatRef.current = b;
        setBeatPulse((x) => x + 1);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [state.playing, state.bpm, deck, engineRef]);

  const getNow = () => engineRef.current?.getDeckPosition(deck) ?? posRef.current;

  const beatDur = state.bpm ? 60 / state.bpm : 0;

  const snap = (t: number) => {
    if (!state.quantize || !beatDur) return Math.max(0, t);
    return Math.round(t / beatDur) * beatDur;
  };

  const togglePlay = () => {
    if (!hasTrack) return;
    const next = !state.playing;
    setDeck(deck, { playing: next });
    bus.emit(next ? 'deck.play' : 'deck.pause', { deck });
  };

  const emitTempo = (value: number) => {
    setDeck(deck, { tempo: value });
    bus.emit('deck.tempo', { deck, value });
  };

  const setLoopBars = (beats: number) => {
    if (!beatDur) return;
    const start = Math.max(0, snap(getNow()));
    const end = Math.min(state.duration, start + beats * beatDur);
    if (end <= start) return;
    setDeck(deck, { loopStart: start, loopEnd: end, loopEnabled: true });
    bus.emit('deck.loop', { deck, start, end });
    bus.emit('deck.loop.enabled', { deck, enabled: true });
  };

  const toggleLoop = () => {
    const next = !state.loopEnabled;
    setDeck(deck, { loopEnabled: next });
    bus.emit('deck.loop.enabled', { deck, enabled: next });
  };

  const jumpBeats = (n: number) => {
    if (!beatDur || !hasTrack) return;
    const target = Math.max(0, Math.min(state.duration, snap(getNow() + n * beatDur)));
    engineRef.current?.seekDeck(deck, target);
    setPos(target);
  };

  const jumpToCue = (i: number) => {
    const cue = state.cues[i];
    if (cue === null) return;
    engineRef.current?.seekDeck(deck, cue);
    setPos(cue);
  };

  const setCueAt = (i: number, value: number | null) => {
    const next = [...state.cues];
    next[i] = value;
    setDeck(deck, { cues: next });
  };

  const handleCueClick = (i: number, e: React.MouseEvent) => {
    if (e.shiftKey || state.cues[i] === null) {
      setCueAt(i, Math.max(0, snap(getNow())));
    } else {
      jumpToCue(i);
    }
  };

  const clearCue = (i: number) => setCueAt(i, null);

  const syncToMaster = () => {
    if (isMaster) return;
    const ref = useDeckStore.getState().decks[masterDeck];
    if (!ref.bpm || !state.bpm) return;
    const rate = ref.bpm / state.bpm;
    const clamped = Math.max(0.92, Math.min(1.08, rate));
    emitTempo(clamped);
    const bd = 60 / (state.bpm * clamped);
    const snapped = Math.round(getNow() / bd) * bd;
    engineRef.current?.seekDeck(deck, snapped);
  };

  const tapBpm = () => {
    const now = performance.now();
    const taps = tapsRef.current.filter((t) => now - t < 2500);
    taps.push(now);
    tapsRef.current = taps;
    if (taps.length >= 2) {
      let sum = 0;
      for (let i = 1; i < taps.length; i++) sum += taps[i] - taps[i - 1];
      const avg = sum / (taps.length - 1);
      const bpm = 60000 / avg;
      if (bpm >= 40 && bpm <= 220) {
        setDeck(deck, { bpm: Math.round(bpm * 10) / 10 });
      }
    }
  };

  const cueBackToStart = () => {
    engineRef.current?.seekDeck(deck, 0);
    setPos(0);
  };

  const scrubTo = (newPos: number) => {
    engineRef.current?.seekDeck(deck, newPos);
    setPos(newPos);
  };

  const videoId = state.youtubeVideoId;
  const artwork = videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;
  const title = parseTitle(state.fingerprint);
  const displayTime =
    showRemaining && state.duration > 0 ? -(state.duration - pos) : pos;

  const loopPadActive = (beats: number) => {
    if (beats === 0) return false;
    if (!state.loopEnabled || !beatDur) return false;
    const len = state.loopEnd - state.loopStart;
    return Math.abs(len - beats * beatDur) < beatDur * 0.25;
  };

  return (
    <div className={`deck${videoId ? ' has-video' : ''}`} data-deck={deck}>
      <div className="deck-header">
        <span className="deck-badge">{label}</span>
        <div className="deck-title-wrap">
          <span className="deck-title">
            {title || (videoId ? 'YOUTUBE VIDEO' : hasTrack ? 'LOADED TRACK' : 'NO TRACK LOADED')}
            <span className="deck-sub">
              {videoId ? 'YT' : hasTrack ? 'LOCAL' : 'IDLE'}
            </span>
          </span>
        </div>

        <button
          className="deck-bpm-btn"
          onClick={() => setMasterDeck(deck)}
          title="Click to set as SYNC master"
        >
          {state.bpm ? `${state.bpm.toFixed(1)} BPM` : '-- BPM'}
          {isMaster && <span className="master-dot" />}
        </button>
        <button className="tap-btn" onClick={tapBpm} title="Tap tempo">TAP</button>
        <button
          className={`q-btn ${state.quantize ? 'on' : ''}`}
          onClick={() => setDeck(deck, { quantize: !state.quantize })}
          title="Quantize — snap cues, loops & jumps to the beat"
        >
          Q
        </button>
        <button
          type="button"
          className="deck-time-btn"
          onClick={() => setShowRemaining((v) => !v)}
          title={showRemaining ? 'Show elapsed' : 'Show remaining'}
        >
          {fmtTime(displayTime)} / {fmtTime(state.duration)}
        </button>
      </div>

      <div className="deck-waveform-strip">
        <ScrollingWaveform
          engineRef={engineRef}
          deck={deck}
          peaks={state.peaks}
          duration={state.duration}
          playing={state.playing}
          bpm={state.bpm}
          accent={deck}
          onSeek={hasTrack ? scrubTo : undefined}
        />
      </div>

      <div className="deck-main-area">
        <div className="deck-stage">
          {videoId ? (
            <>
              <DeckVideo
                key={videoId}
                videoId={videoId}
                playing={state.playing}
                tempo={state.tempo}
                getPosition={() => posRef.current}
              />
              <button
                type="button"
                className="deck-video-music-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleMobileSources();
                }}
                title="Open music library"
              >
                ♪
              </button>
            </>
          ) : (
            <div className="deck-jog-wrap">
              <SpinDisk
                position={pos}
                playing={state.playing}
                size={280}
                onTogglePlay={hasTrack ? togglePlay : undefined}
                onScrub={hasTrack ? scrubTo : undefined}
                duration={state.duration}
                label={label}
                artwork={artwork}
              />
              <button
                type="button"
                className="deck-wheel-music-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleMobileSources();
                }}
                title="Open music library"
              >
                <span className="deck-wheel-music-icon">♪</span>
                <span className="deck-wheel-music-label">MUSIC</span>
              </button>
            </div>
          )}
          {state.playing && state.bpm > 0 && (
            <span key={beatPulse} className="beat-flash" />
          )}
        </div>

        <div className="deck-pitch-rail" data-deck={deck}>
          <span className="pitch-rail-label">TEMPO</span>
          <span className="pitch-rail-val">{(state.tempo * 100).toFixed(0)}%</span>
          <VerticalFader
            value={state.tempo}
            min={0.92}
            max={1.08}
            step={0.001}
            onChange={emitTempo}
            deck={deck}
            label={`Deck ${deck} tempo`}
            className="tempo-vfader"
          />
          <span className="pitch-rail-sign">±8%</span>
        </div>
      </div>

      <div className="deck-transport-row">
        <button
          onClick={cueBackToStart}
          className="btn-cue-circle"
          disabled={!hasTrack}
          title="Cue / return to start"
        >
          CUE
        </button>

        <button
          onClick={togglePlay}
          className={`btn-play-circle ${state.playing ? 'playing' : ''}`}
          disabled={!hasTrack}
          title="Play / Pause"
        >
          {state.playing ? '❚❚' : '▶'}
        </button>

        <button
          onClick={syncToMaster}
          className="btn-sync-pill"
          disabled={!state.bpm || isMaster}
          title={isMaster ? 'This deck is the SYNC master' : `Sync to Deck ${masterDeck}`}
        >
          {isMaster ? 'MASTER' : 'BEAT SYNC'}
        </button>
      </div>

      <div className="deck-pad-tabs">
        {PAD_MODES.map((m) => (
          <button
            key={m}
            className={`pad-tab ${state.padMode === m ? 'active' : ''}`}
            onClick={() => setDeck(deck, { padMode: m })}
          >
            {m.toUpperCase()}
          </button>
        ))}
      </div>

      {state.padMode === 'stems' ? (
        <div className="deck-stems-slot">
          <Boundary>
            {StemsComp ? (
              <StemsComp deck={deck} engineRef={engineRef} />
            ) : (
              <div className="deck-idle-hint">Stems module not available</div>
            )}
          </Boundary>
        </div>
      ) : state.padMode === 'loop' ? (
        <div className="deck-performance-pads">
          {LOOP_OPTIONS.map((o) => (
            <button
              key={o.label}
              className={`perf-pad ${loopPadActive(o.beats) ? 'set' : ''}`}
              onClick={() => setLoopBars(o.beats)}
              disabled={!state.bpm || !hasTrack}
              title={`${o.beats} beat loop`}
            >
              {o.label}
            </button>
          ))}
          <button
            className="perf-pad"
            onClick={toggleLoop}
            disabled={!state.bpm || !hasTrack}
            title="Toggle loop off"
          >
            OFF
          </button>
        </div>
      ) : state.padMode === 'jump' ? (
        <div className="deck-performance-pads">
          {JUMP_OPTIONS.map((n) => (
            <button
              key={n}
              className="perf-pad"
              onClick={() => jumpBeats(n)}
              disabled={!state.bpm || !hasTrack}
              title={`Beat jump ${n > 0 ? '+' : ''}${n}`}
            >
              {n > 0 ? `+${n}` : `${n}`}
            </button>
          ))}
        </div>
      ) : (
        <div className="deck-performance-pads">
          {Array.from({ length: CUE_COUNT }).map((_, i) => (
            <button
              key={i}
              className={`perf-pad ${state.cues[i] !== null ? 'set' : ''}`}
              onClick={(e) => handleCueClick(i, e)}
              onContextMenu={(e) => {
                e.preventDefault();
                clearCue(i);
              }}
              title={
                state.cues[i] !== null
                  ? `Pad ${i + 1} @ ${fmtTime(state.cues[i]!)} — click jump · Shift+click overwrite · Right-click clear`
                  : `Pad ${i + 1} empty — click to set cue`
              }
            >
              <span className="perf-pad-num">{i + 1}</span>
            </button>
          ))}
        </div>
      )}

      <div className="deck-loops-row">
        <button
          onClick={toggleLoop}
          className={`loop-toggle ${state.loopEnabled ? 'active' : ''}`}
          disabled={!state.bpm}
        >
          LOOP
        </button>
        {LOOP_OPTIONS.map((o) => (
          <button
            key={o.label}
            onClick={() => setLoopBars(o.beats)}
            disabled={!state.bpm}
            title={`${o.beats} beat loop`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
