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
      page: 0,
      followPlayhead: true,
    });
  });

  it("follows the transport changed from the keyboard", () => {
    useSequencerStore.getState().receive({
      type: "state",
      playing: true,
      recording: true,
      metronome: true,
      bpm: 132,
      swing: 0.6,
    });
    expect(useSequencerStore.getState()).toMatchObject({
      playing: true,
      recording: true,
      metronome: true,
      bpm: 132,
      swing: 0.6,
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
      swing: 0.5,
    });
    expect(useSequencerStore.getState().position).toBeNull();
  });

  it("shows the bar being played when following the playhead", () => {
    useSequencerStore.getState().receive({ type: "position", step: 20 });
    expect(useSequencerStore.getState().page).toBe(1);
    useSequencerStore.getState().setPage(0);
    useSequencerStore.getState().receive({ type: "position", step: 36 });
    expect(useSequencerStore.getState().page).toBe(0);
  });

  it("writes steps recorded from the pads", () => {
    useSequencerStore
      .getState()
      .receive({ type: "recorded", sound: "clap", step: 3, velocity: 77 });
    expect(useSequencerStore.getState().tracks.clap.steps[3]).toBe(77);
  });
});
