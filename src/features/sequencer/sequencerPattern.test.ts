import { DRUM_SOUNDS } from "@src/features/controls/controls";
import { describe, expect, it } from "vitest";
import type { SequencerSettings } from "@src/features/app/appState";
import {
  applyCommand,
  barsOf,
  gridLines,
  isTrackShown,
  lengthForBars,
  MAX_STEPS,
  nextVelocity,
  patternFromSettings,
  tapTempo,
} from "@src/features/sequencer/sequencerPattern";

const settings: SequencerSettings = {
  bpm: 120,
  length: 16,
  beatsPerBar: 4,
  metronome: false,
  tracks: [{ sound: "kick", muted: true, shown: true, steps: [100, 0, 0, 0, 90] }],
};

describe("sequencerPattern", () => {
  it("builds a full pattern from partial settings", () => {
    const pattern = patternFromSettings(settings);
    expect(Object.keys(pattern.tracks)).toEqual(DRUM_SOUNDS);
    expect(pattern.tracks.kick.steps).toHaveLength(MAX_STEPS);
    expect(pattern.tracks.kick.steps[4]).toBe(90);
    expect(pattern.tracks.kick).toMatchObject({ muted: true, shown: true });
    expect(pattern.tracks.snare).toMatchObject({ muted: false, shown: false });
  });

  it("applies step, mute, show and clear commands", () => {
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

    const shown = applyCommand(unmuted, { type: "setShown", sound: "ride", shown: true });
    expect(shown.tracks.ride.shown).toBe(true);

    const cleared = applyCommand(shown, { type: "clear" });
    expect(cleared.tracks.kick.steps.every((velocity) => velocity === 0)).toBe(true);
    expect(cleared.tracks.ride.shown).toBe(true);
  });

  it("clamps tempo and length like the Rust side", () => {
    const pattern = patternFromSettings(settings);
    expect(applyCommand(pattern, { type: "setTempo", bpm: 500 }).bpm).toBe(240);
    expect(applyCommand(pattern, { type: "setLength", steps: 500 }).length).toBe(MAX_STEPS);
  });

  it("keeps the pattern for transport commands", () => {
    const pattern = patternFromSettings(settings);
    expect(applyCommand(pattern, { type: "play" })).toBe(pattern);
  });

  it("converts bars and lengths with any number of beats", () => {
    expect(lengthForBars(0.5, 4)).toBe(8);
    expect(lengthForBars(4, 7)).toBe(112);
    expect(lengthForBars(1, 3)).toBe(12);
    expect(barsOf(8, 4)).toBe(0.5);
    expect(barsOf(24, 3)).toBe(2);
    expect(barsOf(20, 4)).toBe(1);
  });

  it("wraps long patterns into lines of whole bars", () => {
    expect(gridLines(64, 4)).toEqual([
      { start: 0, count: 32 },
      { start: 32, count: 32 },
    ]);
    expect(gridLines(8, 4)).toEqual([{ start: 0, count: 8 }]);
    expect(gridLines(56, 7)).toEqual([
      { start: 0, count: 28 },
      { start: 28, count: 28 },
    ]);
    expect(gridLines(36, 3)).toEqual([
      { start: 0, count: 24 },
      { start: 24, count: 12 },
    ]);
  });

  it("shows chosen tracks and every track that has steps", () => {
    const pattern = patternFromSettings(settings);
    expect(isTrackShown(pattern.tracks.kick, 16)).toBe(true);
    expect(isTrackShown(pattern.tracks.snare, 16)).toBe(false);
    const recorded = applyCommand(pattern, {
      type: "setStep",
      sound: "clap",
      step: 3,
      velocity: 80,
    });
    expect(isTrackShown(recorded.tracks.clap, 16)).toBe(true);
    // A step beyond the pattern length does not play, so it does not count.
    const beyond = applyCommand(pattern, {
      type: "setStep",
      sound: "clap",
      step: 40,
      velocity: 80,
    });
    expect(isTrackShown(beyond.tracks.clap, 16)).toBe(false);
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
});
