import type {
  ControlTarget,
  DrumSound,
  Mapping,
  SequencerAction,
  SynthParam,
} from "@src/features/app/appState";
import {
  DRUM_SOUND_LABELS,
  isCustomSound,
  SEQUENCER_ACTION_LABELS,
  sourceKey,
} from "@src/features/controls/controls";
import type { ControlKind, DeviceControl } from "@src/features/launchkey/launchkeyLayout";
import { fileName } from "@src/features/samples/fileName";
import { SYNTH_PARAM_LABELS } from "@src/features/synth/synthParams";

export type ActionOption = { label: string; target: ControlTarget | null };
export type ActionGroup = { label: string; options: ActionOption[] };

const DRUM_SOUNDS = Object.keys(DRUM_SOUND_LABELS) as DrumSound[];
const PARAMS = Object.keys(SYNTH_PARAM_LABELS) as SynthParam[];
const TRIGGERS: SequencerAction[] = ["playStop", "record", "metronome", "tapTempo"];

const sequencer = (actions: SequencerAction[]): ActionOption[] =>
  actions.map((action) => ({
    label: SEQUENCER_ACTION_LABELS[action],
    target: { kind: "sequencer", action },
  }));

const playing: ActionGroup = {
  label: "Jeu",
  options: [
    { label: "Sustain (maintenu)", target: { kind: "sustain" } },
    { label: "Couper toutes les notes", target: { kind: "allNotesOff" } },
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
          label: "Son",
          options: PARAMS.map((param) => ({
            label: SYNTH_PARAM_LABELS[param],
            target: { kind: "param", param },
          })),
        },
        { label: "Séquenceur", options: sequencer(["tempo"]) },
        { label: "Autre", options: [{ label: "Aucune action", target: null }] },
      ];
    case "button":
      return [
        { label: "Séquenceur", options: sequencer(TRIGGERS) },
        playing,
        { label: "Autre", options: [{ label: "Aucune action", target: null }] },
      ];
    case "pad":
      return [
        {
          label: "Batterie",
          options: DRUM_SOUNDS.flatMap((sound) => {
            const path = drumSamples[sound];
            if (isCustomSound(sound) && !path) return [];
            const label = path ? fileName(path) : DRUM_SOUND_LABELS[sound];
            return [{ label, target: { kind: "drum", sound } }];
          }),
        },
        { label: "Séquenceur", options: sequencer(TRIGGERS) },
        playing,
        { label: "Autre", options: [{ label: "Note du synthé", target: null }] },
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
  attack: "Attaque",
  decay: "Déclin",
  release: "Relâche",
  brightness: "Brillance",
  drums: "Vol. batterie",
  metronome: "Vol. métro",
};

const SHORT_SEQUENCER: Record<SequencerAction, string> = {
  playStop: "Lecture",
  record: "Enreg.",
  metronome: "Métronome",
  tapTempo: "Tap",
  tempo: "Tempo",
};

const SHORT_DRUMS: Record<DrumSound, string> = {
  kick: "Kick",
  kick808: "Kick 808",
  snare: "Caisse cl.",
  clap: "Clap",
  rimshot: "Rim",
  closedHat: "Charley f.",
  openHat: "Charley o.",
  crash: "Crash",
  ride: "Ride",
  lowTom: "Tom bas",
  midTom: "Tom mil.",
  highTom: "Tom haut",
  cowbell: "Cloche",
  clave: "Claves",
  shaker: "Shaker",
  tambourine: "Tambourin",
  pedalHat: "Charley p.",
  tightSnare: "Caisse sèche",
  custom1: "Perso 1",
  custom2: "Perso 2",
  custom3: "Perso 3",
  custom4: "Perso 4",
  custom5: "Perso 5",
  custom6: "Perso 6",
  custom7: "Perso 7",
  custom8: "Perso 8",
};

/** Label printed under a control on the device view. */
export function shortLabel(target: ControlTarget | null, kind: ControlKind) {
  if (!target) return kind === "pad" ? "Note" : "—";
  switch (target.kind) {
    case "param":
      return SHORT_PARAMS[target.param];
    case "drum":
      return SHORT_DRUMS[target.sound];
    case "sequencer":
      return SHORT_SEQUENCER[target.action];
    case "sustain":
      return "Sustain";
    case "allNotesOff":
      return "Stop notes";
  }
}
