import { create } from 'zustand';

export type DeckId = 'A' | 'B';

interface DeckState {
  playing: boolean;
  gain: number;
  eqLow: number;
  eqMid: number;
  eqHigh: number;
  sourceKind: 'file' | 'capture' | 'stream' | null;
}

interface AppState {
  decks: Record<DeckId, DeckState>;
  crossfader: number;
  setDeck: (deck: DeckId, patch: Partial<DeckState>) => void;
  setCrossfader: (value: number) => void;
}

export const useDeckStore = create<AppState>((set) => ({
  decks: {
    A: { playing: false, gain: 1, eqLow: 0, eqMid: 0, eqHigh: 0, sourceKind: null },
    B: { playing: false, gain: 1, eqLow: 0, eqMid: 0, eqHigh: 0, sourceKind: null },
  },
  crossfader: 0.5,
  setDeck: (deck, patch) =>
    set((state) => ({
      decks: { ...state.decks, [deck]: { ...state.decks[deck], ...patch } },
    })),
  setCrossfader: (value) => set({ crossfader: value }),
}));
