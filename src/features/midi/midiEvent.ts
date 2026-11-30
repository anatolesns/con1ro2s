// Mirrors `MidiEvent` in src-tauri/src/midi_event.rs.
export type MidiEvent =
  | { type: "noteOn"; channel: number; note: number; velocity: number }
  | { type: "noteOff"; channel: number; note: number }
  | { type: "controlChange"; channel: number; controller: number; value: number }
  | { type: "pitchBend"; channel: number; value: number };

/** Payload of the `midi` event (src-tauri/src/midi_input.rs). */
export type MidiPayload = {
  event: MidiEvent;
  /** Consumed by a control mapping instead of being played. */
  mapped: boolean;
};

export const MIDI_EVENT = "midi";
