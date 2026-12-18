import { create } from 'zustand';

export type SampleMode = 'oneshot' | 'loop' | 'gate';

export interface SamplePad {
  id: number;
  name: string;
  color: string;
  bufferKey: string | null;
  source: 'builtin' | 'youtube' | 'local' | null;
  sourceLabel: string;
  mode: SampleMode;
  volume: number;
  loaded: boolean;
}

const PAD_COLORS = [
  '#00d0ff', '#38bdf8', '#a855f7', '#f472b6',
  '#ff9500', '#ffd93d', '#22d97d', '#ff4d6d',
  '#84cc16', '#f97316', '#06b6d4', '#8b5cf6',
  '#ec4899', '#f59e0b', '#10b981', '#ef4444',
];

function makePad(id: number, name: string, bufferKey: string): SamplePad {
  return {
    id,
    name,
    color: PAD_COLORS[id % PAD_COLORS.length],
    bufferKey,
    source: 'builtin',
    sourceLabel: 'BUILT-IN',
    mode: 'oneshot',
    volume: 1,
    loaded: true,
  };
}

const DEFAULT_PADS: SamplePad[] = [
  makePad(0, 'KICK', 'builtin:kick'),
  makePad(1, 'SNARE', 'builtin:snare'),
  makePad(2, 'CLAP', 'builtin:clap'),
  makePad(3, 'HAT', 'builtin:closedhat'),
  makePad(4, 'OHAT', 'builtin:openhat'),
  makePad(5, 'RIM', 'builtin:rimshot'),
  makePad(6, 'TOM', 'builtin:tom'),
  makePad(7, 'COWBELL', 'builtin:cowbell'),
  makePad(8, 'RISER', 'builtin:riser'),
  makePad(9, 'IMPACT', 'builtin:impact'),
  makePad(10, 'SUBDROP', 'builtin:subdrop'),
  makePad(11, 'LASER', 'builtin:laser'),
  makePad(12, 'STAB', 'builtin:stab'),
  makePad(13, 'BRAKE', 'builtin:vinylbrake'),
  makePad(14, 'AIRHORN', 'builtin:airhorn'),
  makePad(15, 'BOOM', 'builtin:boom'),
];

interface SamplerState {
  pads: SamplePad[];
  selectedId: number;
  masterVolume: number;
  activeIds: Set<number>;
  setPad: (id: number, patch: Partial<SamplePad>) => void;
  selectPad: (id: number) => void;
  setMasterVolume: (v: number) => void;
  markActive: (id: number, on: boolean) => void;
  resetBuiltins: () => void;
}

export const useSamplerStore = create<SamplerState>((set) => ({
  pads: DEFAULT_PADS.map((p) => ({ ...p })),
  selectedId: 0,
  masterVolume: 0.9,
  activeIds: new Set(),
  setPad: (id, patch) =>
    set((s) => ({
      pads: s.pads.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    })),
  selectPad: (id) => set({ selectedId: id }),
  setMasterVolume: (v) => set({ masterVolume: v }),
  markActive: (id, on) =>
    set((s) => {
      const next = new Set(s.activeIds);
      if (on) next.add(id);
      else next.delete(id);
      return { activeIds: next };
    }),
  resetBuiltins: () => set({ pads: DEFAULT_PADS.map((p) => ({ ...p })) }),
}));
