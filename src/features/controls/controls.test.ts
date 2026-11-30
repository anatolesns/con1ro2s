import { describe, expect, it } from "vitest";
import type { Mapping } from "@src/features/app/appState";
import {
  assignSource,
  describeSource,
  eventControl,
  learnedSource,
  TARGET_OPTIONS,
  targetValue,
} from "@src/features/controls/controls";

const knob: Mapping = {
  id: "knob-1",
  label: "Potard 1",
  source: { kind: "controlChange", channel: 0, controller: 21 },
  target: { kind: "param", param: "volume" },
};
const pad: Mapping = {
  id: "pad-1",
  label: "Pad 1",
  source: { kind: "note", channel: 9, note: 40 },
  target: null,
};

describe("controls", () => {
  it("reads the live value of a control", () => {
    expect(eventControl({ type: "controlChange", channel: 0, controller: 21, value: 64 })).toEqual({
      key: "cc:0:21",
      value: 64,
    });
    expect(eventControl({ type: "noteOn", channel: 9, note: 40, velocity: 99 })).toEqual({
      key: "note:9:40",
      value: 99,
    });
    expect(eventControl({ type: "noteOff", channel: 9, note: 40 })).toEqual({
      key: "note:9:40",
      value: 0,
    });
    expect(eventControl({ type: "pitchBend", channel: 0, value: 0 })).toBeNull();
  });

  it("learns from control changes and pressed notes only", () => {
    expect(learnedSource({ type: "controlChange", channel: 0, controller: 22, value: 3 })).toEqual({
      kind: "controlChange",
      channel: 0,
      controller: 22,
    });
    expect(learnedSource({ type: "noteOn", channel: 9, note: 36, velocity: 50 })).toEqual({
      kind: "note",
      channel: 9,
      note: 36,
    });
    expect(learnedSource({ type: "noteOff", channel: 9, note: 36 })).toBeNull();
  });

  it("moves a source that was used by another mapping", () => {
    const mappings = assignSource([knob, pad], "pad-1", {
      kind: "controlChange",
      channel: 0,
      controller: 21,
    });
    expect(mappings[0].source).toBeNull();
    expect(mappings[1].source).toEqual(knob.source);
  });

  it("describes sources with 1-based channels", () => {
    expect(describeSource(knob.source)).toBe("CC 21 · canal 1");
    expect(describeSource(pad.source)).toBe("Note 40 (E2) · canal 10");
    expect(describeSource(null)).toBe("—");
  });

  it("offers every drum sound as a target", () => {
    const drums = TARGET_OPTIONS.filter((option) => option.target?.kind === "drum");
    expect(drums).toHaveLength(16);
    expect(targetValue({ kind: "drum", sound: "snare" })).toBe("drum:snare");
  });

  it("offers the sequencer actions as targets", () => {
    const sequencer = TARGET_OPTIONS.filter((option) => option.target?.kind === "sequencer");
    expect(sequencer.map((option) => option.value)).toEqual([
      "sequencer:playStop",
      "sequencer:record",
      "sequencer:metronome",
      "sequencer:tapTempo",
      "sequencer:tempo",
      "sequencer:swing",
    ]);
  });

  it("round-trips targets through select values", () => {
    for (const option of TARGET_OPTIONS) {
      expect(targetValue(option.target)).toBe(option.value);
    }
  });
});
