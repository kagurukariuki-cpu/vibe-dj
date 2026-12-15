import { startAutoMix } from '../engine/automix';
import { useDeckStore, type DeckId } from '../store/deckStore';

export function AutoMix() {
  const automixing = useDeckStore((s) => s.automixing);
  const decks = useDeckStore((s) => s.decks);

  const go = (target: DeckId, duration: number) => {
    const other: DeckId = target === 'A' ? 'B' : 'A';
    if (!decks[other].sourceKind) {
      alert('Target deck has no track loaded.');
      return;
    }
    startAutoMix(target, duration);
  };

  return (
    <div className="automix">
      <span className="label">AutoMix:</span>
      <button disabled={automixing} onClick={() => go('A', 4)}>→ A (4s)</button>
      <button disabled={automixing} onClick={() => go('A', 8)}>→ A (8s)</button>
      <button disabled={automixing} onClick={() => go('B', 4)}>→ B (4s)</button>
      <button disabled={automixing} onClick={() => go('B', 8)}>→ B (8s)</button>
      {automixing && <span className="automix-indicator">mixing…</span>}
    </div>
  );
}
