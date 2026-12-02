import { describe, expect, it } from "vitest";
import { stepVariants } from "@src/features/sequencer/sequencerVariants";

const backgrounds = (props: Parameters<typeof stepVariants>[0]) =>
  stepVariants(props)
    .split(" ")
    .filter((name) => name.startsWith("bg-"));

describe("stepVariants", () => {
  it("gives every step exactly one background", () => {
    expect(backgrounds({ filled: true, underPlayhead: false, evenBeat: true })).toEqual([
      "bg-sky-400",
    ]);
    expect(backgrounds({ filled: true, underPlayhead: true, evenBeat: false })).toEqual([
      "bg-sky-200",
    ]);
    expect(backgrounds({ filled: false, underPlayhead: true, evenBeat: true })).toEqual([
      "bg-zinc-500",
    ]);
    expect(backgrounds({ filled: false, underPlayhead: false, evenBeat: false })).toEqual([
      "bg-zinc-800",
    ]);
  });
});
