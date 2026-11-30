// Mirrors `MidiEvent` in src-tauri/src/midi_event.rs.
export type MidiEvent =
  | { type: "noteOn"; channel: number; note: number; velocity: number }
  | { type: "noteOff"; channel: number; note: number }
  | { type: "controlChange"; channel: number; controller: number; value: number }
  | { type: "pitchBend"; channel: number; value: number };

export const MIDI_EVENT = "midi";
