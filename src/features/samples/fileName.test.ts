import { describe, expect, it } from "vitest";
import { fileName } from "@src/features/samples/fileName";

describe("fileName", () => {
  it("keeps only the name of the file", () => {
    expect(fileName("/home/me/Kits/Kick 01.wav")).toBe("Kick 01");
    expect(fileName("C:\\Samples\\snare.v2.WAV")).toBe("snare.v2");
    expect(fileName("clap")).toBe("clap");
  });
});
