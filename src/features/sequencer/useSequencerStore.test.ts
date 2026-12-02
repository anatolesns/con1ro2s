import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@tauri-apps/api/core", () => ({ invoke: vi.fn(() => Promise.resolve()) }));

const { useSequencerStore } = await import("@src/features/sequencer/useSequencerStore");

describe("useSequencerStore", () => {
  beforeEach(() => {
    useSequencerStore.setState({
      playing: false,
      recording: false,
      metronome: false,
      position: null,
      length: 16,
      beatsPerBar: 4,
    });
  });

  it("follows the transport changed from the keyboard", () => {
    useSequencerStore.getState().receive({
      type: "state",
      playing: true,
      recording: true,
      metronome: true,
      bpm: 132,
    });
    expect(useSequencerStore.getState()).toMatchObject({
      playing: true,
      recording: true,
      metronome: true,
      bpm: 132,
    });
  });

  it("clears the playhead when stopped from the keyboard", () => {
    useSequencerStore.setState({ playing: true, position: 5 });
    useSequencerStore.getState().receive({
      type: "state",
      playing: false,
      recording: false,
      metronome: false,
      bpm: 110,
    });
    expect(useSequencerStore.getState().position).toBeNull();
  });

  it("writes steps recorded from the pads", () => {
    useSequencerStore
      .getState()
      .receive({ type: "recorded", sound: "clap", step: 3, velocity: 77 });
    expect(useSequencerStore.getState().tracks.clap.steps[3]).toBe(77);
  });

  it("keeps the number of bars when the beats per bar change", () => {
    useSequencerStore.getState().setBars(2);
    expect(useSequencerStore.getState().length).toBe(32);
    useSequencerStore.getState().setBeatsPerBar(3);
    expect(useSequencerStore.getState()).toMatchObject({ beatsPerBar: 3, length: 24 });
  });

  it("supports half a bar", () => {
    useSequencerStore.getState().setBars(0.5);
    expect(useSequencerStore.getState().length).toBe(8);
  });
});
