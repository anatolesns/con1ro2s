import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";
import type { SynthParam, SynthParams } from "@src/features/app/appState";

type SynthStore = {
  params: SynthParams;
  /** From the UI: forwarded to the synth. */
  setParam: (param: SynthParam, value: number) => void;
  /** From a mapped knob: the synth already has it. */
  receiveParam: (param: SynthParam, value: number) => void;
  save: () => void;
};

export const useSynthStore = create<SynthStore>()((set) => ({
  params: { volume: 0.8, attack: 0.2, decay: 0.75, release: 0.5, brightness: 0.5, drums: 0.8 },
  setParam: (param, value) => {
    set((state) => ({ params: { ...state.params, [param]: value } }));
    invoke("set_synth_param", { param, value }).catch((error: unknown) =>
      console.error("Could not set synth param", error),
    );
  },
  receiveParam: (param, value) => set((state) => ({ params: { ...state.params, [param]: value } })),
  save: () => {
    invoke("save_settings").catch((error: unknown) =>
      console.error("Could not save settings", error),
    );
  },
}));
