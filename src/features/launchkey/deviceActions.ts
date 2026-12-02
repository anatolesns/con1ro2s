import type {
  ControlTarget,
  DrumSound,
  Mapping,
  SequencerAction,
  SynthParam,
} from "@src/features/app/appState";
import {
  DRUM_SOUNDS,
  drumSoundLabel,
  isCustomSound,
  SEQUENCER_ACTION_LABELS,
  sourceKey,
} from "@src/features/controls/controls";
import type { ControlKind, DeviceControl } from "@src/features/launchkey/launchkeyLayout";
import { fileName } from "@src/features/samples/paths";
import { SYNTH_PARAM_LABELS } from "@src/features/synth/synthParams";

export type ActionOption = { label: string; target: ControlTarget | null };
export type ActionGroup = { label: string; options: ActionOption[] };

const PARAMS = Object.keys(SYNTH_PARAM_LABELS) as SynthParam[];
const TRIGGERS: SequencerAction[] = ["playStop", "record", "metronome", "tapTempo"];

const sequencer = (actions: SequencerAction[]): ActionOption[] =>
  actions.map((action) => ({
    label: SEQUENCER_ACTION_LABELS[action],
    target: { kind: "sequencer", action },
  }));

const playing: ActionGroup = {
  label: "Playing",
  options: [
    { label: "Sustain (held)", target: { kind: "sustain" } },
    { label: "Stop all notes", target: { kind: "allNotesOff" } },
  ],
};

/**
 * What each kind of control can do: knobs turn, buttons and pads are hit.
 * Pads also offer the custom sounds that have a WAV file.
 */
export function actionGroups(
  kind: ControlKind,
  drumSamples: Partial<Record<DrumSound, string>> = {},
): ActionGroup[] {
  switch (kind) {
    case "knob":
      return [
        {
          label: "Sound",
          options: PARAMS.map((param) => ({
            label: SYNTH_PARAM_LABELS[param],
            target: { kind: "param", param },
          })),
        },
        { label: "Sequencer", options: sequencer(["tempo"]) },
        { label: "Other", options: [{ label: "No action", target: null }] },
      ];
    case "button":
      return [
        { label: "Sequencer", options: sequencer(TRIGGERS) },
        playing,
        { label: "Other", options: [{ label: "No action", target: null }] },
      ];
    case "pad":
      return [
        {
          label: "Drums",
          options: DRUM_SOUNDS.flatMap((sound) => {
            const path = drumSamples[sound];
            if (isCustomSound(sound) && !path) return [];
            return [{ label: drumSoundLabel(sound, path), target: { kind: "drum", sound } }];
          }),
        },
        { label: "Sequencer", options: sequencer(TRIGGERS) },
        playing,
        { label: "Other", options: [{ label: "Synth note", target: null }] },
      ];
  }
}

/** The mapping of a control, if the settings list it. */
export function findMapping(mappings: Mapping[], control: DeviceControl) {
  const key = sourceKey(control.source);
  return mappings.find((mapping) => mapping.source && sourceKey(mapping.source) === key);
}

/** What the control does now: an unlisted control does its preset action (like the Rust side). */
export function effectiveTarget(mapping: Mapping | undefined, control: DeviceControl) {
  return mapping ? mapping.target : control.defaultTarget;
}

const SHORT_PARAMS: Record<SynthParam, string> = {
  volume: "Volume",
  attack: "Attack",
  decay: "Decay",
  release: "Release",
  brightness: "Brightness",
  drums: "Drums vol.",
  metronome: "Click vol.",
};

const SHORT_SEQUENCER: Record<SequencerAction, string> = {
  playStop: "Play",
  record: "Rec",
  metronome: "Click",
  tapTempo: "Tap",
  tempo: "Tempo",
};

const SHORT_DRUMS: Record<DrumSound, string> = {
  kick: "Kick",
  kick808: "808 kick",
  snare: "Snare",
  clap: "Clap",
  rimshot: "Rim",
  closedHat: "Closed HH",
  openHat: "Open HH",
  crash: "Crash",
  ride: "Ride",
  lowTom: "Low tom",
  midTom: "Mid tom",
  highTom: "High tom",
  cowbell: "Cowbell",
  clave: "Claves",
  shaker: "Shaker",
  tambourine: "Tambourine",
  pedalHat: "Pedal HH",
  tightSnare: "Tight snare",
  custom1: "Custom 1",
  custom2: "Custom 2",
  custom3: "Custom 3",
  custom4: "Custom 4",
  custom5: "Custom 5",
  custom6: "Custom 6",
  custom7: "Custom 7",
  custom8: "Custom 8",
};

/** Label printed under a control on the device view; a drum shows its WAV file, if any. */
export function shortLabel(target: ControlTarget | null, kind: ControlKind, samplePath?: string) {
  if (!target) return kind === "pad" ? "Note" : "—";
  switch (target.kind) {
    case "param":
      return SHORT_PARAMS[target.param];
    case "drum":
      return samplePath ? fileName(samplePath) : SHORT_DRUMS[target.sound];
    case "sequencer":
      return SHORT_SEQUENCER[target.action];
    case "sustain":
      return "Sustain";
    case "allNotesOff":
      return "Stop notes";
  }
}
