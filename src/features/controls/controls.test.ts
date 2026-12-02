import { describe, expect, it } from "vitest";
import type { Mapping } from "@src/features/app/appState";
import { eventControl, targetKey, withTarget } from "@src/features/controls/controls";

const knobControl = {
  id: "knob-1",
  label: "Potard 1",
  source: { kind: "controlChange" as const, channel: 0, controller: 21 },
};
const knob: Mapping = { ...knobControl, target: { kind: "param", param: "volume" } };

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

  it("gives each target a distinct key", () => {
    expect(targetKey(null)).toBe("none");
    expect(targetKey({ kind: "drum", sound: "snare" })).toBe("drum:snare");
    expect(targetKey({ kind: "param", param: "decay" })).toBe("param:decay");
    expect(targetKey({ kind: "sequencer", action: "tempo" })).toBe("sequencer:tempo");
    expect(targetKey({ kind: "sustain" })).toBe("sustain");
  });

  it("changes the action of a listed control", () => {
    const mappings = withTarget([knob], { ...knobControl, label: "ignored" }, null);
    expect(mappings).toEqual([{ ...knob, target: null }]);
  });

  it("adds the mapping of a control that is not listed", () => {
    const pad = {
      id: "pad-1",
      label: "Pad 1",
      source: { kind: "note" as const, channel: 9, note: 40 },
    };
    const mappings = withTarget([knob], pad, { kind: "drum", sound: "clap" });
    expect(mappings).toHaveLength(2);
    expect(mappings[1]).toEqual({ ...pad, target: { kind: "drum", sound: "clap" } });
  });

  it("keeps ids unique when adding", () => {
    const other = {
      ...knobControl,
      source: { kind: "controlChange" as const, channel: 0, controller: 99 },
    };
    const mappings = withTarget([knob], { ...other, id: "knob-1" }, null);
    expect(new Set(mappings.map((mapping) => mapping.id)).size).toBe(2);
  });
});
