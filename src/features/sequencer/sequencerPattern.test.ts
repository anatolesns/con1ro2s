import { describe, expect, it } from "vitest";
import type { SequencerSettings } from "@src/features/app/appState";
import {
  applyCommand,
  barOf,
  DRUM_SOUNDS,
  MAX_STEPS,
  nextVelocity,
  patternFromSettings,
  tapTempo,
} from "@src/features/sequencer/sequencerPattern";

const settings: SequencerSettings = {
  bpm: 120,
  swing: 0.5,
  length: 16,
  metronome: false,
  tracks: [{ sound: "kick", muted: true, steps: [100, 0, 0, 0, 90] }],
};

describe("sequencerPattern", () => {
  it("builds a full pattern from partial settings", () => {
    const pattern = patternFromSettings(settings);
    expect(Object.keys(pattern.tracks)).toEqual(DRUM_SOUNDS);
    expect(pattern.tracks.kick.steps).toHaveLength(MAX_STEPS);
    expect(pattern.tracks.kick.steps[4]).toBe(90);
    expect(pattern.tracks.kick.muted).toBe(true);
    expect(pattern.tracks.snare.steps.every((velocity) => velocity === 0)).toBe(true);
  });

  it("applies step, mute and clear commands", () => {
    const pattern = patternFromSettings(settings);
    const withSnare = applyCommand(pattern, {
      type: "setStep",
      sound: "snare",
      step: 4,
      velocity: 110,
    });
    expect(withSnare.tracks.snare.steps[4]).toBe(110);
    expect(pattern.tracks.snare.steps[4]).toBe(0);

    const unmuted = applyCommand(withSnare, { type: "setMuted", sound: "kick", muted: false });
    expect(unmuted.tracks.kick.muted).toBe(false);

    const cleared = applyCommand(unmuted, { type: "clear" });
    expect(cleared.tracks.kick.steps.every((velocity) => velocity === 0)).toBe(true);
    expect(cleared.tracks.kick.muted).toBe(false);
  });

  it("clamps tempo and swing like the Rust side", () => {
    const pattern = patternFromSettings(settings);
    expect(applyCommand(pattern, { type: "setTempo", bpm: 500 }).bpm).toBe(240);
    expect(applyCommand(pattern, { type: "setSwing", swing: 0.2 }).swing).toBe(0.5);
  });

  it("keeps the pattern for transport commands", () => {
    const pattern = patternFromSettings(settings);
    expect(applyCommand(pattern, { type: "play" })).toBe(pattern);
  });

  it("cycles velocities", () => {
    expect(nextVelocity(0)).toBe(60);
    expect(nextVelocity(60)).toBe(100);
    expect(nextVelocity(90)).toBe(100);
    expect(nextVelocity(100)).toBe(127);
    expect(nextVelocity(127)).toBe(60);
  });

  it("computes a tempo from taps", () => {
    expect(tapTempo([1000])).toBeNull();
    expect(tapTempo([0, 500, 1000, 1500])).toBe(120);
    expect(tapTempo([0, 3000])).toBeNull();
    expect(tapTempo([0, 100])).toBe(240);
  });

  it("finds the bar of a step", () => {
    expect(barOf(0)).toBe(0);
    expect(barOf(15)).toBe(0);
    expect(barOf(16)).toBe(1);
    expect(barOf(63)).toBe(3);
  });
});
