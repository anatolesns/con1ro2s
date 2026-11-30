import { invoke } from "@tauri-apps/api/core";
import { create } from "zustand";
import type { DrumSound } from "@src/features/app/appState";
import {
  applyCommand,
  barOf,
  DEFAULT_VELOCITY,
  DRUM_SOUNDS,
  MAX_STEPS,
  nextVelocity,
  type Pattern,
  type SequencerCommand,
  type SequencerEvent,
} from "@src/features/sequencer/sequencerPattern";

type SequencerStore = Pattern & {
  playing: boolean;
  recording: boolean;
  /** Step under the playhead, null when stopped. */
  position: number | null;
  /** Bar shown in the grid. */
  page: number;
  /** Show the bar being played. */
  followPlayhead: boolean;
  /** Velocity painted while the mouse button is held on the grid. */
  paintVelocity: number | null;
  send: (command: SequencerCommand) => void;
  togglePlay: () => void;
  toggleRecording: () => void;
  startPaint: (sound: DrumSound, step: number) => void;
  paint: (sound: DrumSound, step: number) => void;
  stopPaint: () => void;
  cycleVelocity: (sound: DrumSound, step: number) => void;
  setLength: (steps: number) => void;
  setPage: (page: number) => void;
  setFollowPlayhead: (followPlayhead: boolean) => void;
  audition: (sound: DrumSound) => void;
  receive: (event: SequencerEvent) => void;
};

const emptyTracks = Object.fromEntries(
  DRUM_SOUNDS.map((sound) => [sound, { muted: false, steps: Array<number>(MAX_STEPS).fill(0) }]),
) as Pattern["tracks"];

export const useSequencerStore = create<SequencerStore>()((set, get) => {
  const send = (command: SequencerCommand) => {
    set((state) => applyCommand(state, command));
    invoke("sequencer", { command }).catch((error: unknown) =>
      console.error("Sequencer command failed", error),
    );
  };

  const setStep = (sound: DrumSound, step: number, velocity: number) => {
    if (get().tracks[sound].steps[step] !== velocity)
      send({ type: "setStep", sound, step, velocity });
  };

  return {
    bpm: 110,
    swing: 0.5,
    length: 16,
    metronome: false,
    tracks: emptyTracks,
    playing: false,
    recording: false,
    position: null,
    page: 0,
    followPlayhead: true,
    paintVelocity: null,
    send,
    togglePlay: () => {
      const playing = !get().playing;
      set(playing ? { playing } : { playing, recording: false, position: null });
      send({ type: playing ? "play" : "stop" });
    },
    toggleRecording: () => {
      const recording = !get().recording;
      set({ recording });
      send({ type: "setRecording", enabled: recording });
      // Arming while stopped starts playback, like on a drum machine.
      if (recording && !get().playing) {
        set({ playing: true });
        send({ type: "play" });
      }
    },
    startPaint: (sound, step) => {
      // Clicking a lit step erases, an empty one draws; dragging repeats it.
      const velocity = get().tracks[sound].steps[step] > 0 ? 0 : DEFAULT_VELOCITY;
      set({ paintVelocity: velocity });
      setStep(sound, step, velocity);
    },
    paint: (sound, step) => {
      const velocity = get().paintVelocity;
      if (velocity !== null) setStep(sound, step, velocity);
    },
    stopPaint: () => set({ paintVelocity: null }),
    cycleVelocity: (sound, step) =>
      setStep(sound, step, nextVelocity(get().tracks[sound].steps[step])),
    setLength: (steps) => {
      send({ type: "setLength", steps });
      set((state) => ({ page: Math.min(state.page, barOf(steps - 1)) }));
    },
    setPage: (page) => set({ page, followPlayhead: false }),
    setFollowPlayhead: (followPlayhead) => set({ followPlayhead }),
    audition: (sound) => {
      invoke("play_drum", { sound, velocity: DEFAULT_VELOCITY }).catch((error: unknown) =>
        console.error("Could not play drum", error),
      );
    },
    receive: (event) => {
      switch (event.type) {
        case "position": {
          const { followPlayhead, page } = get();
          const followedPage = followPlayhead && event.step !== null ? barOf(event.step) : page;
          set({ position: event.step, page: followedPage });
          return;
        }
        case "recorded":
          set((state) => applyCommand(state, { ...event, type: "setStep" }));
          return;
        case "state": {
          const { playing, recording, metronome, bpm, swing } = event;
          set((state) => ({
            playing,
            recording,
            metronome,
            bpm,
            swing,
            position: playing ? state.position : null,
          }));
        }
      }
    },
  };
});
