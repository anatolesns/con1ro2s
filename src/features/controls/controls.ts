import type {
  ControlSource,
  ControlTarget,
  DrumSound,
  Mapping,
  SequencerAction,
} from "@src/features/app/appState";
import type { MidiEvent } from "@src/features/midi/midiEvent";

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
};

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
