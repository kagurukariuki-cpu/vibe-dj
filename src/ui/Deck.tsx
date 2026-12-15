import { bus } from '../engine/ControlBus';
import { useDeckStore, type DeckId } from '../store/deckStore';

interface Props {
  deck: DeckId;
  label: string;
}

export function Deck({ deck, label }: Props) {
  const state = useDeckStore((s) => s.decks[deck]);
  const setDeck = useDeckStore((s) => s.setDeck);

  const togglePlay = () => {
    const next = !state.playing;
    setDeck(deck, { playing: next });
    bus.emit(next ? 'deck.play' : 'deck.pause', { deck });
  };

  return (
    <div className="deck">
      <h2>Deck {label}</h2>
      <button onClick={togglePlay}>{state.playing ? 'Pause' : 'Play'}</button>
      <label>
        Gain
        <input
          type="range"
          min="0"
          max="1.5"
          step="0.01"
          value={state.gain}
          onChange={(e) => {
            const value = Number(e.target.value);
            setDeck(deck, { gain: value });
            bus.emit('deck.gain', { deck, value });
          }}
        />
      </label>
      <label>
        EQ Low
        <input
          type="range"
          min="-12"
          max="12"
          step="0.1"
          value={state.eqLow}
          onChange={(e) => {
            const value = Number(e.target.value);
            setDeck(deck, { eqLow: value });
            bus.emit('deck.eq', { deck, band: 'low', value });
          }}
        />
      </label>
    </div>
  );
}
