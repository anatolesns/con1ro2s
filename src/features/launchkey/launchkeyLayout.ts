import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  type LucideIcon,
} from "lucide-react";
import type {
  ControlSource,
  ControlTarget,
  DrumSound,
  SequencerAction,
  SynthParam,
} from "@src/features/app/appState";

// Mirrors the Launchkey Mini preset of src-tauri/src/presets.rs (ids, labels, messages).

export type ControlKind = "knob" | "button" | "pad";

export type DeviceControl = {
  id: string;
  label: string;
  kind: ControlKind;
  source: ControlSource;
  /** Printed on the device; round buttons have none. */
  icon?: LucideIcon;
  /** What the control does until the user changes it, so that none stays empty. */
  defaultTarget: ControlTarget;
};

const MAIN_CHANNEL = 0;
const PAD_CHANNEL = 9;

const cc = (controller: number): ControlSource => ({
  kind: "controlChange",
  channel: MAIN_CHANNEL,
  controller,
});

const param = (param: SynthParam): ControlTarget => ({ kind: "param", param });
const sequencer = (action: SequencerAction): ControlTarget => ({ kind: "sequencer", action });

const KNOB_TARGETS: ControlTarget[] = [
  param("volume"),
  param("attack"),
  param("decay"),
  param("release"),
  param("brightness"),
  param("drums"),
  sequencer("tempo"),
  param("metronome"),
];

export const KNOBS: DeviceControl[] = KNOB_TARGETS.map((defaultTarget, index) => ({
  id: `knob-${index + 1}`,
  label: `Potard ${index + 1}`,
  kind: "knob",
  source: cc(21 + index),
  defaultTarget,
}));

const pad = (index: number, note: number, sound: DrumSound): DeviceControl => ({
  id: `pad-${index}`,
  label: `Pad ${index}`,
  kind: "pad",
  source: { kind: "note", channel: PAD_CHANNEL, note },
  defaultTarget: { kind: "drum", sound },
});

/** A classic kit: the most played sounds on the bottom row, toms and variations on top. */
export const PAD_ROWS: DeviceControl[][] = [
  [
    pad(1, 40, "highTom"),
    pad(2, 41, "midTom"),
    pad(3, 42, "lowTom"),
    pad(4, 43, "pedalHat"),
    pad(5, 48, "tightSnare"),
    pad(6, 49, "kick808"),
    pad(7, 50, "shaker"),
    pad(8, 51, "tambourine"),
  ],
  [
    pad(9, 36, "kick"),
    pad(10, 37, "snare"),
    pad(11, 38, "closedHat"),
    pad(12, 39, "openHat"),
    pad(13, 44, "clap"),
    pad(14, 45, "rimshot"),
    pad(15, 46, "crash"),
    pad(16, 47, "ride"),
  ],
];

const button = (
  controller: number,
  label: string,
  defaultTarget: ControlTarget,
  icon?: LucideIcon,
): DeviceControl => ({
  id: `button-${controller}`,
  label,
  kind: "button",
  source: cc(controller),
  icon,
  defaultTarget,
});

/** At the end of each pad row. */
export const ROUND_BUTTONS: DeviceControl[] = [
  button(108, "Bouton rond haut", { kind: "sustain" }),
  button(109, "Bouton rond bas", sequencer("tapTempo")),
];

export const SCENE_BUTTONS: DeviceControl[] = [
  button(104, "Scène haut", sequencer("playStop"), ChevronUpIcon),
  button(105, "Scène bas", sequencer("record"), ChevronDownIcon),
];

export const TRACK_BUTTONS: DeviceControl[] = [
  button(106, "Piste gauche", sequencer("metronome"), ChevronLeftIcon),
  button(107, "Piste droite", sequencer("tapTempo"), ChevronRightIcon),
];

/** The Launchkey Mini has 25 keys. */
export const DEVICE_KEY_COUNT = 25;

/** The note port, not the InControl one. */
export function isLaunchkeyPort(name: string) {
  return /launchkey/i.test(name) && !/incontrol/i.test(name);
}
