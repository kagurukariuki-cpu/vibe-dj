import { bus } from '../engine/ControlBus';
import { useDeckStore } from '../store/deckStore';

export function Mixer() {
  const crossfader = useDeckStore((s) => s.crossfader);
  const setCrossfader = useDeckStore((s) => s.setCrossfader);

  return (
    <div className="mixer">
      <h2>Mixer</h2>
      <label>
        Crossfader
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={crossfader}
          onChange={(e) => {
            const value = Number(e.target.value);
            setCrossfader(value);
            bus.emit('crossfader', value);
          }}
        />
      </label>
    </div>
  );
}
