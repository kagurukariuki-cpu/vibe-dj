import { useState } from 'react';
import { separateStems, type StemName } from '../engine/stems';
import { bus } from '../engine/ControlBus';
import { useDeckStore, type DeckId } from '../store/deckStore';
import { getTrackData, saveTrackData } from '../engine/db';

const STEMS: StemName[] = ['drums', 'bass', 'other', 'vocals'];

export function Stems({ deck }: { deck: DeckId }) {
  const state = useDeckStore((s) => s.decks[deck]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [enabled, setEnabled] = useState<Record<StemName, boolean>>({
    drums: true, bass: true, other: true, vocals: true,
  });
  const [ready, setReady] = useState(false);

  const run = async () => {
    if (!state.fingerprint || state.sourceKind !== 'file') {
      alert('Load a local file first — stems need a decoded buffer.');
      return;
    }
    setBusy(true);
    try {
      const saved = await getTrackData(state.fingerprint);
      if ((saved as any)?.stemsReady) {
        setReady(true);
        setBusy(false);
        return;
      }
      // We need the AudioBuffer — ask the engine via a global hook.
      const engine = (window as any).__vibeEngine;
      const buffer: AudioBuffer | undefined = engine?.getDeckBuffer?.(deck);
      if (!buffer) {
        alert('Deck buffer not available. Reload the track and retry.');
        setBusy(false);
        return;
      }
      await separateStems(buffer, (p) => setProgress(p));
      await saveTrackData(state.fingerprint, { stemsReady: true } as any);
      setReady(true);
    } catch (err) {
      console.error(err);
      alert('Stem separation failed: ' + (err instanceof Error ? err.message : err));
    } finally {
      setBusy(false);
    }
  };

  const toggle = (stem: StemName) => {
    const next = { ...enabled, [stem]: !enabled[stem] };
    setEnabled(next);
    bus.emit('deck.stems', { deck, enabled: next });
  };

  return (
    <div className="stems">
      <span className="label">Stems:</span>
      {!ready && (
        <button onClick={run} disabled={busy}>
          {busy ? `Separating… ${(progress * 100).toFixed(0)}%` : 'Separate'}
        </button>
      )}
      {ready && STEMS.map((s) => (
        <button
          key={s}
          className={enabled[s] ? 'active' : ''}
          onClick={() => toggle(s)}
        >
          {s}
        </button>
      ))}
    </div>
  );
}
