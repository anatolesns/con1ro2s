import type {
  ControlSource,
  ControlTarget,
  DrumSound,
  Mapping,
  SequencerAction,
} from "@src/features/app/appState";
import type { MidiEvent } from "@src/features/midi/midiEvent";
import { fileName } from "@src/features/samples/paths";

export function sourceKey(source: ControlSource) {
  return source.kind === "note"
    ? `note:${source.channel}:${source.note}`
    : `cc:${source.channel}:${source.controller}`;
}

/** Control touched by an event and its 0..127 value, for live display. */
export function eventControl(event: MidiEvent): { key: string; value: number } | null {
  switch (event.type) {
    case "controlChange":
      return {
        key: sourceKey({
          kind: "controlChange",
          channel: event.channel,
          controller: event.controller,
        }),
        value: event.value,
      };
    case "noteOn":
      return { key: sourceKey({ kind: "note", ...event }), value: event.velocity };
    case "noteOff":
      return { key: sourceKey({ kind: "note", ...event }), value: 0 };
    case "pitchBend":
      return null;
  }
}

export const DRUM_SOUND_LABELS: Record<DrumSound, string> = {
  kick: "Grosse caisse",
  kick808: "Grosse caisse 808",
  snare: "Caisse claire",
  clap: "Clap",
  rimshot: "Rimshot",
  closedHat: "Charleston fermé",
  openHat: "Charleston ouvert",
  crash: "Crash",
  ride: "Ride",
  lowTom: "Tom basse",
  midTom: "Tom medium",
  highTom: "Tom aigu",
  cowbell: "Cloche",
  clave: "Claves",
  shaker: "Shaker",
  tambourine: "Tambourin",
  pedalHat: "Charleston pédale",
  tightSnare: "Caisse claire sèche",
  custom1: "Son perso 1",
  custom2: "Son perso 2",
  custom3: "Son perso 3",
  custom4: "Son perso 4",
  custom5: "Son perso 5",
  custom6: "Son perso 6",
  custom7: "Son perso 7",
  custom8: "Son perso 8",
};

/** Every sound, in the order of the Rust `DrumSound::ALL` (sequencer tracks). */
export const DRUM_SOUNDS = Object.keys(DRUM_SOUND_LABELS) as DrumSound[];

/** Name shown for a sound: its WAV file when it has one. */
export function drumSoundLabel(sound: DrumSound, samplePath?: string) {
  return samplePath ? fileName(samplePath) : DRUM_SOUND_LABELS[sound];
}

/** Slots for the user's WAV files, after the built-in sounds. */
export const CUSTOM_SOUNDS: DrumSound[] = [
  "custom1",
  "custom2",
  "custom3",
  "custom4",
  "custom5",
  "custom6",
  "custom7",
  "custom8",
];

export function isCustomSound(sound: DrumSound) {
  return CUSTOM_SOUNDS.includes(sound);
}

export const SEQUENCER_ACTION_LABELS: Record<SequencerAction, string> = {
  playStop: "Lecture / Stop",
  record: "Enregistrement",
  metronome: "Métronome",
  tapTempo: "Tap tempo",
  tempo: "Tempo",
};

/** Stable key of an action, to compare targets. */
export function targetKey(target: ControlTarget | null) {
  if (!target) return "none";
  switch (target.kind) {
    case "param":
      return `param:${target.param}`;
    case "drum":
      return `drum:${target.sound}`;
    case "sequencer":
      return `sequencer:${target.action}`;
    default:
      return target.kind;
  }
}

/** Sets the action of the control sending `source`, adding its mapping when missing. */
export function withTarget(
  mappings: Mapping[],
  control: { id: string; label: string; source: ControlSource },
  target: ControlTarget | null,
): Mapping[] {
  const key = sourceKey(control.source);
  const index = mappings.findIndex(
    (mapping) => mapping.source !== null && sourceKey(mapping.source) === key,
  );
  if (index >= 0)
    return mappings.map((mapping, current) =>
      current === index ? { ...mapping, target } : mapping,
    );
  const idTaken = mappings.some((mapping) => mapping.id === control.id);
  const id = idTaken ? `${control.id}-${key}` : control.id;
  return [...mappings, { id, label: control.label, source: control.source, target }];
}
