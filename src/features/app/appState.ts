// Mirrors the serde types of src-tauri/src (settings.rs, mapping.rs, synth_params.rs).

export type SynthParam = "volume" | "attack" | "decay" | "release" | "brightness" | "drums";

export type DrumSound =
  | "kick"
  | "kick808"
  | "snare"
  | "clap"
  | "rimshot"
  | "closedHat"
  | "openHat"
  | "crash"
  | "ride"
  | "lowTom"
  | "midTom"
  | "highTom"
  | "cowbell"
  | "clave"
  | "shaker"
  | "tambourine";

/** Every value is normalized to 0..1. */
export type SynthParams = Record<SynthParam, number>;

export type KeyboardSettings = {
  keyCount: number;
  lowNote: number;
  followOctave: boolean;
};

export type ControlSource =
  | { kind: "controlChange"; channel: number; controller: number }
  | { kind: "note"; channel: number; note: number };

export type SequencerAction = "playStop" | "record" | "metronome" | "tapTempo" | "tempo" | "swing";

export type ControlTarget =
  | { kind: "param"; param: SynthParam }
  | { kind: "drum"; sound: DrumSound }
  | { kind: "sequencer"; action: SequencerAction }
  | { kind: "sustain" }
  | { kind: "allNotesOff" };

export type Mapping = {
  id: string;
  label: string;
  source: ControlSource | null;
  target: ControlTarget | null;
};

export type SequencerTrack = {
  sound: DrumSound;
  muted: boolean;
  /** Velocity of each of the 64 steps, 0 when empty. */
  steps: number[];
};

export type SequencerSettings = {
  bpm: number;
  /** 0.5 is straight, 0.75 is a hard shuffle. */
  swing: number;
  /** In steps (16ths), a whole number of bars. */
  length: number;
  metronome: boolean;
  tracks: SequencerTrack[];
};

export type Settings = {
  version: number;
  keyboard: KeyboardSettings;
  synth: SynthParams;
  mappings: Mapping[];
  sequencer: SequencerSettings;
  midiInput: string | null;
};

export type AppState = {
  settings: Settings;
  connectedInput: string | null;
  audioError: string | null;
};
