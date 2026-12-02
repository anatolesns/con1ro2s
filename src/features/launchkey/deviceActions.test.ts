import { describe, expect, it } from "vitest";
import type { Mapping } from "@src/features/app/appState";
import { targetKey } from "@src/features/controls/controls";
import {
  actionGroups,
  effectiveTarget,
  findMapping,
  shortLabel,
} from "@src/features/launchkey/deviceActions";
import {
  isLaunchkeyPort,
  KNOBS,
  PAD_ROWS,
  ROUND_BUTTONS,
  SCENE_BUTTONS,
  TRACK_BUTTONS,
} from "@src/features/launchkey/launchkeyLayout";

const firstPad = PAD_ROWS[1][0];

describe("deviceActions", () => {
  it("offers actions that fit each kind of control", () => {
    const keys = (kind: "knob" | "button" | "pad") =>
      actionGroups(kind).flatMap((group) =>
        group.options.map((option) => targetKey(option.target)),
      );
    expect(keys("knob")).toContain("param:volume");
    expect(keys("knob")).toContain("sequencer:tempo");
    expect(keys("knob")).not.toContain("sequencer:playStop");
    expect(keys("button")).toContain("sequencer:playStop");
    expect(keys("button")).not.toContain("param:volume");
    expect(keys("pad").filter((key) => key.startsWith("drum:"))).toHaveLength(18);
  });

  it("finds the mapping of a control by its MIDI message", () => {
    const mapping: Mapping = {
      id: "anything",
      label: "Mon pad",
      source: { kind: "note", channel: 9, note: 36 },
      target: { kind: "allNotesOff" },
    };
    expect(findMapping([mapping], firstPad)).toBe(mapping);
    expect(findMapping([mapping], KNOBS[0])).toBeUndefined();
  });

  it("gives unlisted controls their preset action, as the Rust side does", () => {
    expect(effectiveTarget(undefined, firstPad)).toEqual({ kind: "drum", sound: "kick" });
    expect(effectiveTarget(undefined, KNOBS[7])).toEqual({ kind: "param", param: "metronome" });
    expect(effectiveTarget(undefined, ROUND_BUTTONS[1])).toEqual({
      kind: "sequencer",
      action: "tapTempo",
    });
    const notePad: Mapping = { id: "p", label: "p", source: firstPad.source, target: null };
    expect(effectiveTarget(notePad, firstPad)).toBeNull();
  });

  it("prints short labels", () => {
    expect(shortLabel({ kind: "drum", sound: "closedHat" }, "pad")).toBe("Closed HH");
    expect(shortLabel({ kind: "sequencer", action: "tapTempo" }, "button")).toBe("Tap");
    expect(shortLabel(null, "pad")).toBe("Note");
    expect(shortLabel(null, "knob")).toBe("—");
  });

  it("describes every control of the Launchkey Mini once", () => {
    const controls = [
      ...KNOBS,
      ...PAD_ROWS.flat(),
      ...ROUND_BUTTONS,
      ...SCENE_BUTTONS,
      ...TRACK_BUTTONS,
    ];
    expect(controls).toHaveLength(30);
    expect(new Set(controls.map((control) => control.id)).size).toBe(30);
    expect(new Set(controls.map((control) => JSON.stringify(control.source))).size).toBe(30);
  });

  it("picks the note port of the Launchkey", () => {
    expect(isLaunchkeyPort("Launchkey Mini:Launchkey Mini LK Mini MIDI 20:0")).toBe(true);
    expect(isLaunchkeyPort("Launchkey Mini:Launchkey Mini LK Mini InControl 20:1")).toBe(false);
    expect(isLaunchkeyPort("Midi Through:Midi Through Port-0 14:0")).toBe(false);
  });

  it("offers on pads only the custom sounds that have a file", () => {
    const drums = (samples: Record<string, string>) =>
      actionGroups("pad", samples)[0].options.map((option) => option.label);
    expect(drums({})).not.toContain("Custom sound 1");
    expect(drums({ custom2: "/kits/Vinyl Kick.wav" })).toContain("Vinyl Kick");
  });
});
