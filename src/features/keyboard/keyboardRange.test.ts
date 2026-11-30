import { describe, expect, it } from "vitest";
import {
  followNote,
  highNote,
  normalizeRange,
  shiftOctave,
} from "@src/features/keyboard/keyboardRange";

describe("keyboardRange", () => {
  it("snaps the low note to a C", () => {
    expect(normalizeRange({ keyCount: 25, lowNote: 50 })).toEqual({ keyCount: 25, lowNote: 48 });
  });

  it("forces A0 to C8 for a full piano", () => {
    const range = normalizeRange({ keyCount: 88, lowNote: 48 });
    expect(range).toEqual({ keyCount: 88, lowNote: 21 });
    expect(highNote(range)).toBe(108);
  });

  it("keeps every key in the MIDI range", () => {
    expect(shiftOctave({ keyCount: 25, lowNote: 0 }, -1).lowNote).toBe(0);
    const top = shiftOctave({ keyCount: 61, lowNote: 60 }, 10);
    expect(highNote(top)).toBeLessThanOrEqual(127);
  });

  it("follows notes played outside of the range", () => {
    const range = { keyCount: 25, lowNote: 48 };
    expect(followNote(range, 60)).toBe(range);
    expect(followNote(range, 73).lowNote).toBe(60);
    expect(followNote(range, 47).lowNote).toBe(36);
    expect(followNote(range, 20).lowNote).toBe(12);
  });
});
