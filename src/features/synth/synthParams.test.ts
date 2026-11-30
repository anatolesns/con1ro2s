import { describe, expect, it } from "vitest";
import { formatParam, paramSeconds } from "@src/features/synth/synthParams";

describe("synthParams", () => {
  it("maps time params exponentially like the Rust synth", () => {
    expect(paramSeconds("attack", 0)).toBeCloseTo(0.001);
    expect(paramSeconds("attack", 1)).toBeCloseTo(2);
    expect(paramSeconds("decay", 0.5)).toBeCloseTo(1.414, 2);
  });

  it("formats values for display", () => {
    expect(formatParam("volume", 0.8)).toBe("80 %");
    expect(formatParam("attack", 0)).toBe("1 ms");
    expect(formatParam("decay", 1)).toBe("10.0 s");
  });
});
