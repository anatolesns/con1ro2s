import { describe, expect, it } from "vitest";
import { fileName, folderName, relativeName } from "@src/features/samples/paths";
describe("fileName", () => {
  it("keeps only the name of the file", () => {
    expect(fileName("/home/me/Kits/Kick 01.wav")).toBe("Kick 01");
    expect(fileName("C:\\Samples\\snare.v2.WAV")).toBe("snare.v2");
    expect(fileName("clap")).toBe("clap");
  });
});

describe("folderName", () => {
  it("keeps the last folder", () => {
    expect(folderName("/home/me/Samples/")).toBe("Samples");
    expect(folderName("C:\\Kits\\909")).toBe("909");
  });
});

describe("relativeName", () => {
  it("shows the subfolder and drops the extension", () => {
    expect(relativeName("/home/me/Samples", "/home/me/Samples/Kicks/kick 1.wav")).toBe(
      "Kicks/kick 1",
    );
    expect(relativeName("/a", "/b/snare.wav")).toBe("/b/snare");
  });
});
