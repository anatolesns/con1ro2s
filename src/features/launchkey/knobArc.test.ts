import { describe, expect, it } from "vitest";
import { knobAngle, knobArcPath } from "@src/features/launchkey/knobArc";

describe("knobArc", () => {
  it("maps a level to the knob angle", () => {
    expect(knobAngle(0)).toBe(-135);
    expect(knobAngle(0.5)).toBe(0);
    expect(knobAngle(1)).toBe(135);
    expect(knobAngle(2)).toBe(135);
  });

  it("uses the large arc past half a turn", () => {
    expect(knobArcPath(20, 10, knobAngle(0.2))).toContain(" 0 0 1 ");
    expect(knobArcPath(20, 10, knobAngle(0.9))).toContain(" 0 1 1 ");
  });
});
