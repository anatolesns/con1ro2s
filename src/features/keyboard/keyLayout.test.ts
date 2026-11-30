import { describe, expect, it } from "vitest";
import { computeKeyLayout, isBlackKey, noteName } from "@src/features/keyboard/keyLayout";

describe("keyLayout", () => {
  it("lays out an 88-key piano", () => {
    const { keys, whiteKeyCount } = computeKeyLayout(21, 108);
    expect(keys).toHaveLength(88);
    expect(whiteKeyCount).toBe(52);
    expect(keys.filter((key) => key.black)).toHaveLength(36);
  });

  it("draws white keys before black keys", () => {
    const { keys } = computeKeyLayout(60, 72);
    const firstBlack = keys.findIndex((key) => key.black);
    expect(keys.slice(firstBlack).every((key) => key.black)).toBe(true);
  });

  it("centers black keys on the boundary between white keys", () => {
    const { keys } = computeKeyLayout(60, 64);
    const cSharp = keys.find((key) => key.note === 61);
    const d = keys.find((key) => key.note === 62);
    expect(d?.x).toBe(1);
    expect(cSharp && cSharp.x + cSharp.width / 2).toBe(1);
  });

  it("identifies black keys and note names", () => {
    expect(isBlackKey(61)).toBe(true);
    expect(isBlackKey(64)).toBe(false);
    expect(noteName(60)).toBe("C4");
    expect(noteName(21)).toBe("A0");
    expect(noteName(70)).toBe("A#4");
  });
});
