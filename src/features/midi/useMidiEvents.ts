import type { SynthParam } from "@src/features/app/appState";
import { useControlStore } from "@src/features/controls/useControlStore";
import { useKeyboardStore } from "@src/features/keyboard/useKeyboardStore";
import { MIDI_EVENT, type MidiPayload } from "@src/features/midi/midiEvent";
import { useMidiStore } from "@src/features/midi/useMidiStore";
import { SEQUENCER_EVENT, type SequencerEvent } from "@src/features/sequencer/sequencerPattern";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";
import { useSynthStore } from "@src/features/synth/useSynthStore";
import { useTauriEvent } from "@src/hooks/useTauriEvent";

const SYNTH_PARAM_EVENT = "synth-param";

function dispatchMidi({ event, mapped }: MidiPayload) {
  useControlStore.getState().receive(event);
  if (mapped) return;
  useMidiStore.getState().apply(event);
  if (event.type === "noteOn") useKeyboardStore.getState().showNote(event.note);
}

function dispatchSynthParam({ param, value }: { param: SynthParam; value: number }) {
  useSynthStore.getState().receiveParam(param, value);
}

function dispatchSequencer(event: SequencerEvent) {
  useSequencerStore.getState().receive(event);
}

/** Feeds the stores with the events emitted by the Rust side. */
export function useMidiEvents() {
  useTauriEvent(MIDI_EVENT, dispatchMidi);
  useTauriEvent(SYNTH_PARAM_EVENT, dispatchSynthParam);
  useTauriEvent(SEQUENCER_EVENT, dispatchSequencer);
}
