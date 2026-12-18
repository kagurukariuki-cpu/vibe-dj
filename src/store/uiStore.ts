import { create } from 'zustand';

interface UiState {
  mobileSourcesOpen: boolean;
  setMobileSourcesOpen: (v: boolean) => void;
  toggleMobileSources: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  mobileSourcesOpen: false,
  setMobileSourcesOpen: (v) => set({ mobileSourcesOpen: v }),
  toggleMobileSources: () =>
    set((s) => ({ mobileSourcesOpen: !s.mobileSourcesOpen })),
}));
