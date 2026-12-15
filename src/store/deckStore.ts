import { create } from 'zustand';

export type DeckId = 'A' | 'B';
export type PadMode = 'cue' | 'loop' | 'jump' | 'stems';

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
  echo: number;
  reverb: number;
  flanger: number;
  echoBeats: number;
  zoom: number;
  sourceKind: 'file' | 'capture' | 'youtube-embed' | 'stream' | null;
  ytPosition: number;
  youtubeVideoId: string | null;
  peaks: Float32Array | null;
  duration: number;
  loopStart: number;
  loopEnd: number;
  loopEnabled: boolean;
  cues: (number | null)[];
  fingerprint: string | null;
  // Phase 1/2
  padMode: PadMode;
  quantize: boolean;
  keylock: boolean;
  key: string | null;
}

interface AppState {
  decks: Record<DeckId, DeckState>;
  crossfader: number;
  masterEcho: number;
  masterReverb: number;
  recording: boolean;
  automixing: boolean;
  masterDeck: DeckId;
  autoGain: boolean;
  setDeck: (deck: DeckId, patch: Partial<DeckState>) => void;
  setCrossfader: (value: number) => void;
  setMaster: (patch: { masterEcho?: number; masterReverb?: number }) => void;
  setRecording: (v: boolean) => void;
  setAutomixing: (v: boolean) => void;
  setMasterDeck: (d: DeckId) => void;
  setAutoGain: (v: boolean) => void;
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
    echo: 0,
    reverb: 0,
    flanger: 0,
    echoBeats: 0.5,
    zoom: 1,
    sourceKind: null,
    peaks: null,
    duration: 0,
    loopStart: 0,
    loopEnd: 0,
    loopEnabled: false,
    cues: Array(CUE_COUNT).fill(null),
    fingerprint: null,
    ytPosition: 0,
    youtubeVideoId: null,
    padMode: 'cue',
    quantize: true,
    keylock: false,
    key: null,
  };
}

export const useDeckStore = create<AppState>((set) => ({
  decks: { A: makeInitialDeck(), B: makeInitialDeck() },
  crossfader: 0.5,
  masterEcho: 0,
  masterReverb: 0,
  recording: false,
  automixing: false,
  masterDeck: 'A',
  autoGain: true,
  setDeck: (deck, patch) =>
    set((state) => ({
      decks: { ...state.decks, [deck]: { ...state.decks[deck], ...patch } },
    })),
  setCrossfader: (value) => set({ crossfader: value }),
  setMaster: (patch) => set(patch),
  setRecording: (v) => set({ recording: v }),
  setAutomixing: (v) => set({ automixing: v }),
  setMasterDeck: (d) => set({ masterDeck: d }),
  setAutoGain: (v) => set({ autoGain: v }),
}));
