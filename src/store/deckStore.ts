import { create } from 'zustand';

export type DeckId = 'A' | 'B';

interface DeckState {
  playing: boolean;
  gain: number;
  eqLow: number;
  eqMid: number;
  eqHigh: number;
  filter: number;
  sourceKind: 'file' | 'capture' | 'stream' | null;
  peaks: Float32Array | null;
  duration: number;
}

interface AppState {
  decks: Record<DeckId, DeckState>;
  crossfader: number;
  setDeck: (deck: DeckId, patch: Partial<DeckState>) => void;
  setCrossfader: (value: number) => void;
}

const initialDeck: DeckState = {
  playing: false,
  gain: 1,
  eqLow: 0,
  eqMid: 0,
  eqHigh: 0,
  filter: 1,
  sourceKind: null,
  peaks: null,
  duration: 0,
};

export const useDeckStore = create<AppState>((set) => ({
  decks: { A: { ...initialDeck }, B: { ...initialDeck } },
  crossfader: 0.5,
  setDeck: (deck, patch) =>
    set((state) => ({
      decks: { ...state.decks, [deck]: { ...state.decks[deck], ...patch } },
    })),
  setCrossfader: (value) => set({ crossfader: value }),
}));
