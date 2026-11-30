import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";
import type { Mapping } from "@src/features/app/appState";
import { assignSource, eventControl, learnedSource } from "@src/features/controls/controls";
import type { MidiEvent } from "@src/features/midi/midiEvent";

type ControlStore = {
  mappings: Mapping[];
  /** Mapping waiting for the next control to be touched. */
  learningId: string | null;
  /** Last 0..127 value of each control, by source key. */
  values: Record<string, number>;
  updateMapping: (id: string, patch: Partial<Omit<Mapping, "id">>) => void;
  addMapping: () => void;
  removeMapping: (id: string) => void;
  setLearningId: (id: string | null) => void;
  receive: (event: MidiEvent) => void;
  resetToPreset: () => void;
  applyDefaultDrums: () => void;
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
    learningId: null,
    values: {},
    updateMapping: (id, patch) =>
      saveMappings(
        get().mappings.map((mapping) => (mapping.id === id ? { ...mapping, ...patch } : mapping)),
      ),
    addMapping: () => {
      const id = crypto.randomUUID();
      saveMappings([
        ...get().mappings,
        { id, label: `Contrôle ${get().mappings.length + 1}`, source: null, target: null },
      ]);
      set({ learningId: id });
    },
    removeMapping: (id) => saveMappings(get().mappings.filter((mapping) => mapping.id !== id)),
    setLearningId: (learningId) => set({ learningId }),
    receive: (event) => {
      const control = eventControl(event);
      if (control && get().values[control.key] !== control.value)
        set((state) => ({ values: { ...state.values, [control.key]: control.value } }));
      const { learningId } = get();
      const source = learnedSource(event);
      if (!learningId || !source) return;
      set({ learningId: null });
      saveMappings(assignSource(get().mappings, learningId, source));
    },
    applyDefaultDrums: () => {
      // The backend updates and saves the mappings itself.
      invoke<Mapping[]>("apply_default_drums_to_pads").then(
        (mappings) => set({ mappings }),
        (error: unknown) => console.error("Could not apply default drums", error),
      );
    },
    resetToPreset: () => {
      invoke<Mapping[]>("get_preset_mappings").then(saveMappings, (error: unknown) =>
        console.error("Could not load preset", error),
      );
    },
  };
});
