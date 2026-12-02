import { create } from "zustand";
import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";
import { sendCommand } from "@src/lib/sendCommand";
import type { DrumSound, InstrumentSettings } from "@src/features/app/appState";

type SampleStore = {
  drumSamples: Partial<Record<DrumSound, string>>;
  instrument: InstrumentSettings | null;
  /** Browsed when adding a track. */
  samplesFolder: string | null;
  /** Why the last file could not be loaded. */
  error: string | null;
  /** Resolves to true once the file is playing. */
  loadDrumSample: (sound: DrumSound, path: string) => Promise<boolean>;
  /** Same, with a file picked in a dialog. */
  chooseDrumSample: (sound: DrumSound) => Promise<boolean>;
  clearDrumSample: (sound: DrumSound) => void;
  chooseInstrument: () => Promise<boolean>;
  clearInstrument: () => void;
  setRootNote: (rootNote: number) => void;
  chooseSamplesFolder: () => Promise<void>;
  clearSamplesFolder: () => void;
};

function pickWav() {
  return open({ filters: [{ name: "WAV sound", extensions: ["wav", "WAV"] }] });
}

export const useSampleStore = create<SampleStore>()((set, get) => ({
  drumSamples: {},
  instrument: null,
  samplesFolder: null,
  error: null,
  loadDrumSample: async (sound, path) => {
    try {
      await invoke("set_drum_sample", { sound, path });
      set((state) => ({ drumSamples: { ...state.drumSamples, [sound]: path }, error: null }));
      return true;
    } catch (error) {
      set({ error: String(error) });
      return false;
    }
  },
  chooseDrumSample: async (sound) => {
    const path = await pickWav();
    return path ? get().loadDrumSample(sound, path) : false;
  },
  clearDrumSample: (sound) => {
    const drumSamples = { ...get().drumSamples };
    delete drumSamples[sound];
    set({ drumSamples, error: null });
    sendCommand("set_drum_sample", { sound, path: null });
  },
  chooseInstrument: async () => {
    const path = await pickWav();
    if (!path) return false;
    try {
      const instrument = await invoke<InstrumentSettings | null>("set_instrument", { path });
      set({ instrument, error: null });
      return true;
    } catch (error) {
      set({ error: String(error) });
      return false;
    }
  },
  clearInstrument: () => {
    set({ instrument: null, error: null });
    sendCommand("set_instrument", { path: null });
  },
  setRootNote: (rootNote) => {
    const { instrument } = get();
    if (!instrument) return;
    set({ instrument: { ...instrument, rootNote } });
    sendCommand("set_instrument_root", { rootNote });
  },
  chooseSamplesFolder: async () => {
    const samplesFolder = await open({ directory: true });
    if (!samplesFolder) return;
    set({ samplesFolder });
    sendCommand("set_samples_folder", { path: samplesFolder });
  },
  clearSamplesFolder: () => {
    set({ samplesFolder: null });
    sendCommand("set_samples_folder", { path: null });
  },
}));
