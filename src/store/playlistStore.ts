import { create } from 'zustand';
import type { LibraryTrack } from './libraryStore';

interface PlaylistState {
  queue: LibraryTrack[];
  currentIndex: number;
  autoAdvance: boolean;
  addToQueue: (track: LibraryTrack) => void;
  removeFromQueue: (id: string) => void;
  setCurrentIndex: (i: number) => void;
  next: () => LibraryTrack | null;
  setAutoAdvance: (v: boolean) => void;
  clear: () => void;
}

export const usePlaylistStore = create<PlaylistState>((set, get) => ({
  queue: [],
  currentIndex: -1,
  autoAdvance: true,
  addToQueue: (track) =>
    set((s) => ({ queue: [...s.queue, track] })),
  removeFromQueue: (id) =>
    set((s) => ({ queue: s.queue.filter((t) => t.id !== id) })),
  setCurrentIndex: (i) => set({ currentIndex: i }),
  next: () => {
    const { queue, currentIndex } = get();
    const nextIdx = currentIndex + 1;
    if (nextIdx >= queue.length) return null;
    set({ currentIndex: nextIdx });
    return queue[nextIdx];
  },
  setAutoAdvance: (v) => set({ autoAdvance: v }),
  clear: () => set({ queue: [], currentIndex: -1 }),
}));
