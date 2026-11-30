import { describe, expect, it } from "vitest";
import { applyMidiEvent, initialMidiState } from "@src/features/midi/midiState";

describe("applyMidiEvent", () => {
  it("stores the velocity of a pressed key and clears it on release", () => {
    const pressed = applyMidiEvent(initialMidiState, {
      type: "noteOn",
      channel: 0,
      note: 60,
      velocity: 90,
    });
    expect(pressed.velocities[60]).toBe(90);
    expect(initialMidiState.velocities[60]).toBe(0);

    const released = applyMidiEvent(pressed, { type: "noteOff", channel: 0, note: 60 });
    expect(released.velocities[60]).toBe(0);
  });

  it("keeps the same state when nothing changes", () => {
    const state = applyMidiEvent(initialMidiState, { type: "noteOff", channel: 0, note: 60 });
    expect(state).toBe(initialMidiState);
  });

  it("tracks the sustain pedal and ignores other controllers", () => {
    const down = applyMidiEvent(initialMidiState, {
      type: "controlChange",
      channel: 0,
      controller: 64,
      value: 127,
    });
    expect(down.sustain).toBe(true);

    const modWheel = applyMidiEvent(down, {
      type: "controlChange",
      channel: 0,
      controller: 1,
      value: 10,
    });
    expect(modWheel).toBe(down);

    const up = applyMidiEvent(down, {
      type: "controlChange",
      channel: 0,
      controller: 64,
      value: 0,
    });
    expect(up.sustain).toBe(false);
  });

  it("stores the pitch bend", () => {
    const state = applyMidiEvent(initialMidiState, { type: "pitchBend", channel: 0, value: -4096 });
    expect(state.pitchBend).toBe(-4096);
  });
});
