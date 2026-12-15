import { bus } from './ControlBus';
import { useDeckStore, type DeckId } from '../store/deckStore';

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export function startAutoMix(targetDeck: DeckId, duration: number) {
  const store = useDeckStore.getState();
  const initial = store.crossfader;
  const target = targetDeck === 'A' ? 0 : 1;
  const start = performance.now();

  // If target deck isn't playing, start it
  if (!store.decks[targetDeck].playing && store.decks[targetDeck].sourceKind) {
    store.setDeck(targetDeck, { playing: true });
    bus.emit('deck.play', { deck: targetDeck });
  }

  const tick = () => {
    const elapsed = (performance.now() - start) / 1000;
    const t = Math.min(1, elapsed / duration);
    const eased = easeInOut(t);
    const value = initial + (target - initial) * eased;
    useDeckStore.getState().setCrossfader(value);
    bus.emit('crossfader', value);
    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      useDeckStore.setState({ automixing: false });
    }
  };

  useDeckStore.setState({ automixing: true });
  requestAnimationFrame(tick);
}
