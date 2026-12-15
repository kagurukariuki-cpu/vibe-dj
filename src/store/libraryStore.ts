import { create } from 'zustand';
import { trackFingerprint } from '../engine/db';

export interface LibraryTrack {
  id: string;
  file: File;
  name: string;
  bpm?: number;
  fingerprint: string;
}

interface LibraryState {
  tracks: LibraryTrack[];
  addFiles: (files: File[]) => void;
  updateBpm: (id: string, bpm: number) => void;
  clear: () => void;
}

const AUDIO_EXT = /\.(mp3|wav|ogg|flac|m4a|aac|opus|webm)$/i;

export const useLibraryStore = create<LibraryState>((set, get) => ({
  tracks: [],
  addFiles: (files) => {
    const existing = new Set(get().tracks.map((t) => t.fingerprint));
    const added: LibraryTrack[] = [];
    for (const file of files) {
      const isAudio = file.type.startsWith('audio/') || AUDIO_EXT.test(file.name);
      if (!isAudio) continue;
      const fp = trackFingerprint(file);
      if (existing.has(fp)) continue;
      existing.add(fp);
      added.push({
        id: fp,
        file,
        name: file.name.replace(/\.[^.]+$/, ''),
        fingerprint: fp,
      });
    }
    if (added.length > 0) {
      set((state) => ({ tracks: [...state.tracks, ...added] }));
    }
  },
  updateBpm: (id, bpm) =>
    set((state) => ({
      tracks: state.tracks.map((t) => (t.id === id ? { ...t, bpm } : t)),
    })),
  clear: () => set({ tracks: [] }),
}));
