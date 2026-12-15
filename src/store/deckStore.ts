import { create } from 'zustand';

export type DeckId = 'A' | 'B';

export const CUE_COUNT = 8;

interface DeckState {
  playing: boolean;
  gain: number;
  eqLow: number;
  eqMid: number;
  eqHigh: number;
  filter: number;
  tempo: number;
  bpm: number;
  sourceKind: 'file' | 'capture' | 'stream' | null;
  peaks: Float32Array | null;
  duration: number;
  loopStart: number;
  loopEnd: number;
  loopEnabled: boolean;
  cues: (number | null)[];
}

interface AppState {
  decks: Record<DeckId, DeckState>;
  crossfader: number;
  setDeck: (deck: DeckId, patch: Partial<DeckState>) => void;
  setCrossfader: (value: number) => void;
}

function makeInitialDeck(): DeckState {
  return {
    playing: false,
    gain: 1,
    eqLow: 0,
    eqMid: 0,
    eqHigh: 0,
    filter: 1,
    tempo: 1,
    bpm: 0,
    sourceKind: null,
    peaks: null,
    duration: 0,
    loopStart: 0,
    loopEnd: 0,
    loopEnabled: false,
    cues: Array(CUE_COUNT).fill(null),
  };
}

export const useDeckStore = create<AppState>((set) => ({
  decks: { A: makeInitialDeck(), B: makeInitialDeck() },
  crossfader: 0.5,
  setDeck: (deck, patch) =>
    set((state) => ({
      decks: { ...state.decks, [deck]: { ...state.decks[deck], ...patch } },
    })),
  setCrossfader: (value) => set({ crossfader: value }),
}));
