import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";
import type { ControlSource, ControlTarget, Mapping } from "@src/features/app/appState";
import { eventControl, withTarget } from "@src/features/controls/controls";
import type { MidiEvent } from "@src/features/midi/midiEvent";

type ControlStore = {
  mappings: Mapping[];
  /** Last 0..127 value of each control, by source key. */
  values: Record<string, number>;
  setTarget: (
    control: { id: string; label: string; source: ControlSource },
    target: ControlTarget | null,
  ) => void;
  receive: (event: MidiEvent) => void;
  resetToPreset: () => void;
};

export const useControlStore = create<ControlStore>()((set, get) => {
  const saveMappings = (mappings: Mapping[]) => {
    set({ mappings });
    invoke("set_mappings", { mappings }).catch((error: unknown) =>
      console.error("Could not save mappings", error),
    );
  };

  return {
    mappings: [],
    values: {},
    setTarget: (control, target) => saveMappings(withTarget(get().mappings, control, target)),
    receive: (event) => {
      const control = eventControl(event);
      if (control && get().values[control.key] !== control.value)
        set((state) => ({ values: { ...state.values, [control.key]: control.value } }));
    },
    resetToPreset: () => {
      invoke<Mapping[]>("get_preset_mappings").then(saveMappings, (error: unknown) =>
        console.error("Could not load preset", error),
      );
    },
  };
});
