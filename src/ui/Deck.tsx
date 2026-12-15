import { bus } from '../engine/ControlBus';
import { useDeckStore, type DeckId } from '../store/deckStore';
import { Waveform } from './Waveform';
import type { AudioEngine } from '../engine/AudioEngine';

interface Props {
  deck: DeckId;
  label: string;
  engineRef: React.RefObject<AudioEngine | null>;
}

export function Deck({ deck, label, engineRef }: Props) {
  const state = useDeckStore((s) => s.decks[deck]);
  const setDeck = useDeckStore((s) => s.setDeck);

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

  return (
    <div className="deck">
      <h2>Deck {label}</h2>
      <Waveform
        peaks={state.peaks}
        duration={state.duration}
        deck={deck}
        engineRef={engineRef}
      />
      <button onClick={togglePlay}>{state.playing ? 'Pause' : 'Play'}</button>

      <label>
        Gain
        <input
          type="range" min="0" max="1.5" step="0.01" value={state.gain}
          onChange={(e) => {
            const value = Number(e.target.value);
            setDeck(deck, { gain: value });
            bus.emit('deck.gain', { deck, value });
          }}
        />
      </label>

      <label>
        Low
        <input
          type="range" min="-12" max="12" step="0.1" value={state.eqLow}
          onChange={(e) => {
            const value = Number(e.target.value);
            setDeck(deck, { eqLow: value });
            emitEq('low', value);
          }}
        />
      </label>

      <label>
        Mid
        <input
          type="range" min="-12" max="12" step="0.1" value={state.eqMid}
          onChange={(e) => {
            const value = Number(e.target.value);
            setDeck(deck, { eqMid: value });
            emitEq('mid', value);
          }}
        />
      </label>

      <label>
        High
        <input
          type="range" min="-12" max="12" step="0.1" value={state.eqHigh}
          onChange={(e) => {
            const value = Number(e.target.value);
            setDeck(deck, { eqHigh: value });
            emitEq('high', value);
          }}
        />
      </label>

      <label>
        Filter
        <input
          type="range" min="0" max="1" step="0.01" value={state.filter}
          onChange={(e) => emitFilter(Number(e.target.value))}
        />
      </label>
    </div>
  );
}
