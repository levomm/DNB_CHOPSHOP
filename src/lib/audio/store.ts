import { create } from "zustand";
import type { Slice } from "./analysis";
import type { Variation } from "./variations";
import { DNB_PRESETS, BASS_PRESETS, type DrumPattern } from "./presets";
import type { Mutes } from "./engine";

export type StudioState = {
  fileName: string | null;
  audioBuffer: AudioBuffer | null;
  transientTimes: number[];
  slices: Slice[];
  variations: Variation[];
  selectedVariationId: string | null;
  favorites: Set<string>;
  bpm: number;
  detectedBpm: number | null;
  key: string | null;
  drumPattern: DrumPattern;
  bassNotes: (number | null)[];
  activePresetId: string;
  activeBassId: string;
  swing: number;
  masterFilter: number;
  mutes: Mutes;
  solos: Mutes;
  playing: boolean;
  currentStep: number;
  setFile: (name: string, buffer: AudioBuffer) => void;
  setAnalysis: (t: number[], slices: Slice[], bpm: number | null, key: string | null) => void;
  setVariations: (v: Variation[]) => void;
  selectVariation: (id: string | null) => void;
  toggleFavorite: (id: string) => void;
  setBpm: (bpm: number) => void;
  setPreset: (id: string) => void;
  setBassPreset: (id: string) => void;
  toggleStep: (row: string, step: number) => void;
  setBassNote: (step: number, note: number | null) => void;
  setSwing: (v: number) => void;
  setMasterFilter: (hz: number) => void;
  toggleMute: (row: string) => void;
  toggleSolo: (row: string) => void;
  setPlaying: (p: boolean) => void;
  setCurrentStep: (s: number) => void;
  randomizeDrums: () => void;
};

const initialPreset = DNB_PRESETS[0];
const initialBass = BASS_PRESETS[0];

export const useStudio = create<StudioState>((set, get) => ({
  fileName: null,
  audioBuffer: null,
  transientTimes: [],
  slices: [],
  variations: [],
  selectedVariationId: null,
  favorites: new Set(),
  bpm: 174,
  detectedBpm: null,
  key: null,
  drumPattern: JSON.parse(JSON.stringify(initialPreset.pattern)),
  bassNotes: [...initialBass.notes],
  activePresetId: initialPreset.id,
  activeBassId: initialBass.id,
  swing: initialPreset.swing,
  masterFilter: 20000,
  mutes: {},
  solos: {},
  playing: false,
  currentStep: 0,
  setFile: (name, buffer) => set({ fileName: name, audioBuffer: buffer }),
  setAnalysis: (t, slices, bpm, key) =>
    set({
      transientTimes: t,
      slices,
      detectedBpm: bpm,
      bpm: bpm ?? get().bpm,
      key,
    }),
  setVariations: (v) => set({ variations: v, selectedVariationId: v[0]?.id ?? null }),
  selectVariation: (id) => set({ selectedVariationId: id }),
  toggleFavorite: (id) =>
    set((s) => {
      const f = new Set(s.favorites);
      if (f.has(id)) f.delete(id);
      else f.add(id);
      return { favorites: f };
    }),
  setBpm: (bpm) => set({ bpm }),
  setPreset: (id) => {
    const p = DNB_PRESETS.find((x) => x.id === id);
    if (!p) return;
    set({
      activePresetId: id,
      drumPattern: JSON.parse(JSON.stringify(p.pattern)),
      swing: p.swing,
      bpm: p.bpm,
    });
  },
  setBassPreset: (id) => {
    const b = BASS_PRESETS.find((x) => x.id === id);
    if (!b) return;
    set({ activeBassId: id, bassNotes: [...b.notes] });
  },
  toggleStep: (row, step) =>
    set((s) => {
      const p = { ...s.drumPattern } as DrumPattern;
      const r = row as keyof DrumPattern;
      const arr = [...p[r]];
      arr[step] = !arr[step];
      p[r] = arr;
      return { drumPattern: p };
    }),
  setBassNote: (step, note) =>
    set((s) => {
      const n = [...s.bassNotes];
      n[step] = note;
      return { bassNotes: n };
    }),
  setSwing: (v) => set({ swing: v }),
  setMasterFilter: (hz) => set({ masterFilter: hz }),
  toggleMute: (row) =>
    set((s) => ({ mutes: { ...s.mutes, [row]: !s.mutes[row as keyof Mutes] } })),
  toggleSolo: (row) =>
    set((s) => ({ solos: { ...s.solos, [row]: !s.solos[row as keyof Mutes] } })),
  setPlaying: (p) => set({ playing: p }),
  setCurrentStep: (s) => set({ currentStep: s }),
  randomizeDrums: () =>
    set((s) => {
      const p = { ...s.drumPattern } as DrumPattern;
      for (const k of Object.keys(p) as (keyof DrumPattern)[]) {
        p[k] = p[k].map(() => Math.random() < 0.22);
      }
      // guarantee kick on 1
      p.kick[0] = true;
      p.snare[4] = true;
      p.snare[12] = true;
      return { drumPattern: p };
    }),
}));
