import { create } from "zustand";
import type { MidiEvent } from "@src/features/midi/midiEvent";
import { applyMidiEvent, initialMidiState, type MidiState } from "@src/features/midi/midiState";

type MidiStore = MidiState & {
  apply: (event: MidiEvent) => void;
  reset: () => void;
};

// Components subscribe with narrow selectors so a note only re-renders its own key.
export const useMidiStore = create<MidiStore>()((set) => ({
  ...initialMidiState,
  apply: (event) => set((state) => applyMidiEvent(state, event)),
  reset: () => set(initialMidiState),
}));
