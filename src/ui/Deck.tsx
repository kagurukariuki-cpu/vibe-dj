import { useEffect, useState } from 'react';
import { bus } from '../engine/ControlBus';
import { useDeckStore, type DeckId, CUE_COUNT } from '../store/deckStore';
import { Waveform } from './Waveform';
import type { AudioEngine } from '../engine/AudioEngine';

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

export function Deck({ deck, label, engineRef, otherDeck }: Props) {
  const state = useDeckStore((s) => s.decks[deck]);
  const setDeck = useDeckStore((s) => s.setDeck);
  const [pos, setPos] = useState(0);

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

  const togglePlay = () => {
    const next = !state.playing;
    setDeck(deck, { playing: next });
    bus.emit(next ? 'deck.play' : 'deck.pause', { deck });
  };

  const emitEq = (band: 'low' | 'mid' | 'high', value: number) => {
    bus.emit('deck.eq', { deck, band, value });
  };

  const emitFilter = (value: number) => {
    setDeck(deck, { filter: value });
    bus.emit('deck.filter', { deck, value });
  };

  const emitTempo = (value: number) => {
    setDeck(deck, { tempo: value });
    bus.emit('deck.tempo', { deck, value });
  };

  const setLoopBars = (beats: number) => {
    const bpm = state.bpm;
    if (!bpm) return;
    const beatDur = 60 / bpm;
    const start = Math.max(0, pos);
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

  const jumpToCue = (i: number) => {
    const cue = state.cues[i];
    if (cue === null) return;
    engineRef.current?.seekDeck(deck, cue);
  };

  const setCue = (i: number) => {
    const next = [...state.cues];
    next[i] = pos;
    setDeck(deck, { cues: next });
  };

  const syncToOther = () => {
    const other = useDeckStore.getState().decks[otherDeck];
    if (!other.bpm || !state.bpm) return;
    const rate = other.bpm / state.bpm;
    const clamped = Math.max(0.92, Math.min(1.08, rate));
    emitTempo(clamped);
    // snap to nearest beat
    const beatDur = 60 / (state.bpm * clamped);
    const snapped = Math.round(pos / beatDur) * beatDur;
    engineRef.current?.seekDeck(deck, snapped);
  };

  const beatDur = state.bpm ? 60 / state.bpm : 0;

  return (
    <div className="deck">
      <div className="deck-header">
        <h2>Deck {label}</h2>
        <span className="bpm">{state.bpm ? `${state.bpm.toFixed(1)} BPM` : '-- BPM'}</span>
        <span className="time">{fmtTime(pos)} / {fmtTime(state.duration)}</span>
      </div>

      <Waveform peaks={state.peaks} duration={state.duration} deck={deck} engineRef={engineRef} />

      <div className="transport">
        <button onClick={togglePlay} className="play-btn">
          {state.playing ? 'Pause' : 'Play'}
        </button>
        <button onClick={syncToOther} disabled={!state.bpm}>Sync</button>
        <label className="tempo">
          Tempo {(state.tempo * 100).toFixed(0)}%
          <input
            type="range" min="0.92" max="1.08" step="0.001" value={state.tempo}
            onChange={(e) => emitTempo(Number(e.target.value))}
          />
        </label>
      </div>

      <div className="cues">
        {Array.from({ length: CUE_COUNT }).map((_, i) => (
          <button
            key={i}
            className={`cue ${state.cues[i] !== null ? 'set' : ''}`}
            onClick={(e) => {
              if (e.shiftKey) setCue(i);
              else jumpToCue(i);
            }}
            title="Click: jump · Shift+Click: set"
          >
            {i + 1}
          </button>
        ))}
      </div>

      <div className="loops">
        <button onClick={toggleLoop} className={state.loopEnabled ? 'active' : ''}>
          {state.loopEnabled ? 'Loop ON' : 'Loop OFF'}
        </button>
        {[1, 2, 4, 8, 16].map((b) => (
          <button key={b} onClick={() => setLoopBars(b)} disabled={!state.bpm}>
            {b} beat{b > 1 ? 's' : ''}
          </button>
        ))}
      </div>

      <label>
        Gain
        <input type="range" min="0" max="1.5" step="0.01" value={state.gain}
          onChange={(e) => {
            const value = Number(e.target.value);
            setDeck(deck, { gain: value });
            bus.emit('deck.gain', { deck, value });
          }}
        />
      </label>
      <label>
        Low
        <input type="range" min="-12" max="12" step="0.1" value={state.eqLow}
          onChange={(e) => {
            const value = Number(e.target.value);
            setDeck(deck, { eqLow: value });
            emitEq('low', value);
          }}
        />
      </label>
      <label>
        Mid
        <input type="range" min="-12" max="12" step="0.1" value={state.eqMid}
          onChange={(e) => {
            const value = Number(e.target.value);
            setDeck(deck, { eqMid: value });
            emitEq('mid', value);
          }}
        />
      </label>
      <label>
        High
        <input type="range" min="-12" max="12" step="0.1" value={state.eqHigh}
          onChange={(e) => {
            const value = Number(e.target.value);
            setDeck(deck, { eqHigh: value });
            emitEq('high', value);
          }}
        />
      </label>
      <label>
        Filter
        <input type="range" min="0" max="1" step="0.01" value={state.filter}
          onChange={(e) => emitFilter(Number(e.target.value))}
        />
      </label>
    </div>
  );
}
