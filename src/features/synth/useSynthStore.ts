import { create } from "zustand";
import type { SynthParam, SynthParams } from "@src/features/app/appState";

type SynthStore = {
  params: SynthParams;
  /** From a knob: the synth already has it. */
  receiveParam: (param: SynthParam, value: number) => void;
};

export const useSynthStore = create<SynthStore>()((set) => ({
  params: {
    volume: 0.8,
    attack: 0.2,
    decay: 0.75,
    release: 0.5,
    brightness: 0.5,
    drums: 0.8,
    metronome: 0.7,
  },
  receiveParam: (param, value) => set((state) => ({ params: { ...state.params, [param]: value } })),
}));
