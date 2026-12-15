import { create } from 'zustand';

export type SourceMode = 'local' | 'youtube' | 'cloud';

interface SourceState {
  mode: SourceMode;
  setMode: (mode: SourceMode) => void;
}

export const useSourceStore = create<SourceState>((set) => ({
  mode: 'local',
  setMode: (mode) => set({ mode }),
}));
