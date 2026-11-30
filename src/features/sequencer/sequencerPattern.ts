import type { DrumSound, SequencerSettings } from "@src/features/app/appState";
import { DRUM_SOUND_LABELS } from "@src/features/controls/controls";

// Mirrors src-tauri/src/sequencer.rs.
export type SequencerCommand =
  | { type: "play" }
  | { type: "stop" }
  | { type: "setRecording"; enabled: boolean }
  | { type: "setStep"; sound: DrumSound; step: number; velocity: number }
  | { type: "setTempo"; bpm: number }
  | { type: "setSwing"; swing: number }
  | { type: "setLength"; steps: number }
  | { type: "setMetronome"; enabled: boolean }
  | { type: "setMuted"; sound: DrumSound; muted: boolean }
  | { type: "clear" };

export type SequencerEvent =
  | { type: "position"; step: number | null }
  | { type: "recorded"; sound: DrumSound; step: number; velocity: number }
  | {
      /** Sent after any transport or tempo change, also when made from the keyboard. */
      type: "state";
      playing: boolean;
      recording: boolean;
      metronome: boolean;
      bpm: number;
      swing: number;
    };

export const SEQUENCER_EVENT = "sequencer";
export const MAX_STEPS = 64;
export const STEPS_PER_BAR = 16;
export const STEPS_PER_BEAT = 4;
export const LENGTH_OPTIONS = [16, 32, 64];
export const MIN_BPM = 40;
export const MAX_BPM = 240;
export const MIN_SWING = 0.5;
export const MAX_SWING = 0.75;
/** Velocity of a step drawn with the mouse. */
export const DEFAULT_VELOCITY = 100;
/** Soft, normal and accent, cycled with a right click. */
const VELOCITY_LEVELS = [60, 100, 127];

/** Sequencer tracks, in the order of the Rust `DrumSound::ALL`. */
export const DRUM_SOUNDS = Object.keys(DRUM_SOUND_LABELS) as DrumSound[];

export type Track = { muted: boolean; steps: number[] };

export type Pattern = {
  bpm: number;
  swing: number;
  length: number;
  metronome: boolean;
  tracks: Record<DrumSound, Track>;
};

export function patternFromSettings(settings: SequencerSettings): Pattern {
  const saved = new Map(settings.tracks.map((track) => [track.sound, track]));
  const tracks = Object.fromEntries(
    DRUM_SOUNDS.map((sound) => {
      const track = saved.get(sound);
      const steps = Array.from({ length: MAX_STEPS }, (_, step) => track?.steps[step] ?? 0);
      return [sound, { muted: track?.muted ?? false, steps }];
    }),
  ) as Record<DrumSound, Track>;
  const { bpm, swing, length, metronome } = settings;
  return { bpm, swing, length, metronome, tracks };
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

function updateTrack(pattern: Pattern, sound: DrumSound, patch: (track: Track) => Track): Pattern {
  return { ...pattern, tracks: { ...pattern.tracks, [sound]: patch(pattern.tracks[sound]) } };
}

/** Local copy of the pattern changes made by the Rust side. */
export function applyCommand(pattern: Pattern, command: SequencerCommand): Pattern {
  switch (command.type) {
    case "setStep":
      return updateTrack(pattern, command.sound, (track) => ({
        ...track,
        steps: track.steps.map((velocity, step) =>
          step === command.step ? clamp(command.velocity, 0, 127) : velocity,
        ),
      }));
    case "setTempo":
      return { ...pattern, bpm: clamp(command.bpm, MIN_BPM, MAX_BPM) };
    case "setSwing":
      return { ...pattern, swing: clamp(command.swing, MIN_SWING, MAX_SWING) };
    case "setLength":
      return { ...pattern, length: command.steps };
    case "setMetronome":
      return { ...pattern, metronome: command.enabled };
    case "setMuted":
      return updateTrack(pattern, command.sound, (track) => ({ ...track, muted: command.muted }));
    case "clear": {
      const tracks = Object.fromEntries(
        DRUM_SOUNDS.map((sound) => [
          sound,
          { ...pattern.tracks[sound], steps: Array<number>(MAX_STEPS).fill(0) },
        ]),
      ) as Record<DrumSound, Track>;
      return { ...pattern, tracks };
    }
    case "play":
    case "stop":
    case "setRecording":
      return pattern;
  }
}

/** Right click on a step: soft, normal, accent, then soft again. */
export function nextVelocity(velocity: number) {
  return VELOCITY_LEVELS.find((level) => level > velocity) ?? VELOCITY_LEVELS[0];
}

/** Tempo from the last taps (ms timestamps), or null until there are two close enough. */
export function tapTempo(taps: number[]) {
  const recent = taps.slice(-5);
  const intervals = recent.slice(1).map((time, index) => time - recent[index]);
  if (intervals.length === 0 || intervals.some((interval) => interval > 2000)) return null;
  const average = intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
  return clamp(Math.round(60000 / average), MIN_BPM, MAX_BPM);
}

export function barOf(step: number) {
  return Math.floor(step / STEPS_PER_BAR);
}
