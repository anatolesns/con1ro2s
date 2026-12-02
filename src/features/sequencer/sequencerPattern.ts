import type { DrumSound, SequencerSettings } from "@src/features/app/appState";
import { DRUM_SOUND_LABELS } from "@src/features/controls/controls";

// Mirrors src-tauri/src/sequencer.rs.
export type SequencerCommand =
  | { type: "play" }
  | { type: "stop" }
  | { type: "setRecording"; enabled: boolean }
  | { type: "setStep"; sound: DrumSound; step: number; velocity: number }
  | { type: "setTempo"; bpm: number }
  | { type: "setLength"; steps: number }
  | { type: "setBeatsPerBar"; beats: number }
  | { type: "setMetronome"; enabled: boolean }
  | { type: "setMuted"; sound: DrumSound; muted: boolean }
  | { type: "setShown"; sound: DrumSound; shown: boolean }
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
    };

export const SEQUENCER_EVENT = "sequencer";
export const MAX_STEPS = 128;
export const STEPS_PER_BEAT = 4;
export const MIN_BPM = 40;
export const MAX_BPM = 240;
/** Half a bar, then whole bars. */
export const BAR_OPTIONS = [0.5, 1, 2, 4];
export const BEATS_PER_BAR_OPTIONS = [2, 3, 4, 5, 6, 7];
/** Wider lines would need too small steps: longer patterns wrap, bar by bar. */
const MAX_STEPS_PER_LINE = 32;
/** Velocity of a step drawn with the mouse. */
export const DEFAULT_VELOCITY = 100;
/** Soft, normal and accent, cycled with a right click. */
const VELOCITY_LEVELS = [60, 100, 127];

/** Sequencer tracks, in the order of the Rust `DrumSound::ALL`. */
export const DRUM_SOUNDS = Object.keys(DRUM_SOUND_LABELS) as DrumSound[];

export type Track = { muted: boolean; shown: boolean; steps: number[] };

export type Pattern = {
  bpm: number;
  length: number;
  beatsPerBar: number;
  metronome: boolean;
  tracks: Record<DrumSound, Track>;
};

export function patternFromSettings(settings: SequencerSettings): Pattern {
  const saved = new Map(settings.tracks.map((track) => [track.sound, track]));
  const tracks = Object.fromEntries(
    DRUM_SOUNDS.map((sound) => {
      const track = saved.get(sound);
      const steps = Array.from({ length: MAX_STEPS }, (_, step) => track?.steps[step] ?? 0);
      return [sound, { muted: track?.muted ?? false, shown: track?.shown ?? false, steps }];
    }),
  ) as Record<DrumSound, Track>;
  const { bpm, length, beatsPerBar, metronome } = settings;
  return { bpm, length, beatsPerBar, metronome, tracks };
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
    case "setLength":
      return { ...pattern, length: clamp(command.steps, 1, MAX_STEPS) };
    case "setBeatsPerBar":
      return { ...pattern, beatsPerBar: command.beats };
    case "setMetronome":
      return { ...pattern, metronome: command.enabled };
    case "setMuted":
      return updateTrack(pattern, command.sound, (track) => ({ ...track, muted: command.muted }));
    case "setShown":
      return updateTrack(pattern, command.sound, (track) => ({ ...track, shown: command.shown }));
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

export function stepsPerBar(beatsPerBar: number) {
  return beatsPerBar * STEPS_PER_BEAT;
}

/** Pattern length in steps for a number of bars (0.5 is half a bar). */
export function lengthForBars(bars: number, beatsPerBar: number) {
  return Math.max(1, Math.round(bars * stepsPerBar(beatsPerBar)));
}

/** The bar option matching a length, the closest one when it does not fit exactly. */
export function barsOf(length: number, beatsPerBar: number) {
  const bars = length / stepsPerBar(beatsPerBar);
  return BAR_OPTIONS.reduce((best, option) =>
    Math.abs(option - bars) < Math.abs(best - bars) ? option : best,
  );
}

/** Splits the pattern into lines of whole bars that fit the screen width. */
export function gridLines(length: number, beatsPerBar: number) {
  const barSteps = stepsPerBar(beatsPerBar);
  const lineSteps = Math.max(1, Math.floor(MAX_STEPS_PER_LINE / barSteps)) * barSteps;
  const lines: { start: number; count: number }[] = [];
  for (let start = 0; start < length; start += lineSteps)
    lines.push({ start, count: Math.min(lineSteps, length - start) });
  return lines;
}

/** Tracks listed in the grid: chosen ones and every track that has steps. */
export function isTrackShown(track: Track, length: number) {
  return track.shown || track.steps.slice(0, length).some((velocity) => velocity > 0);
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
