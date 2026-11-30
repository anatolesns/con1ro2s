import type { MidiEvent } from "@src/features/midi/midiEvent";

const SUSTAIN_PEDAL = 64;

export type MidiState = {
  /** Velocity of each held key (0 = released), indexed by MIDI note. */
  velocities: readonly number[];
  sustain: boolean;
  /** -8192..8191, 0 is centered. */
  pitchBend: number;
};

export const initialMidiState: MidiState = {
  velocities: Array<number>(128).fill(0),
  sustain: false,
  pitchBend: 0,
};

function withVelocity(state: MidiState, note: number, velocity: number): MidiState {
  if (state.velocities[note] === velocity) return state;
  const velocities = [...state.velocities];
  velocities[note] = velocity;
  return { ...state, velocities };
}

export function applyMidiEvent(state: MidiState, event: MidiEvent): MidiState {
  switch (event.type) {
    case "noteOn":
      return withVelocity(state, event.note, event.velocity);
    case "noteOff":
      return withVelocity(state, event.note, 0);
    case "controlChange":
      if (event.controller !== SUSTAIN_PEDAL) return state;
      return { ...state, sustain: event.value >= 64 };
    case "pitchBend":
      return { ...state, pitchBend: event.value };
  }
}
