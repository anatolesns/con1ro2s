import type {
  ControlSource,
  ControlTarget,
  DrumSound,
  Mapping,
  SequencerAction,
} from "@src/features/app/appState";
import { noteName } from "@src/features/keyboard/keyLayout";
import type { MidiEvent } from "@src/features/midi/midiEvent";
import { SYNTH_PARAM_LABELS, SYNTH_PARAMS } from "@src/features/synth/synthParams";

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

/** Source learned from an event: a control change, or a pressed note (pads). */
export function learnedSource(event: MidiEvent): ControlSource | null {
  if (event.type === "controlChange")
    return { kind: "controlChange", channel: event.channel, controller: event.controller };
  if (event.type === "noteOn") return { kind: "note", channel: event.channel, note: event.note };
  return null;
}

export function describeSource(source: ControlSource | null) {
  if (!source) return "—";
  const channel = `canal ${source.channel + 1}`;
  return source.kind === "note"
    ? `Note ${source.note} (${noteName(source.note)}) · ${channel}`
    : `CC ${source.controller} · ${channel}`;
}

/** Gives `source` to the mapping `id`, and takes it from any other mapping using it. */
export function assignSource(mappings: Mapping[], id: string, source: ControlSource): Mapping[] {
  const key = sourceKey(source);
  return mappings.map((mapping) => {
    if (mapping.id === id) return { ...mapping, source };
    if (mapping.source && sourceKey(mapping.source) === key) return { ...mapping, source: null };
    return mapping;
  });
}

export const NO_TARGET = "none";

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
};

export const SEQUENCER_ACTION_LABELS: Record<SequencerAction, string> = {
  playStop: "Lecture / Stop",
  record: "Enregistrement",
  metronome: "Métronome",
  tapTempo: "Tap tempo",
  tempo: "Tempo (potard)",
  swing: "Swing (potard)",
};

export type TargetOption = { value: string; label: string; target: ControlTarget | null };

export const TARGET_GROUPS: { label: string; options: TargetOption[] }[] = [
  {
    label: "Notes",
    options: [{ value: NO_TARGET, label: "Jouer normalement", target: null }],
  },
  {
    label: "Batterie",
    options: (Object.keys(DRUM_SOUND_LABELS) as DrumSound[]).map((sound) => ({
      value: `drum:${sound}`,
      label: DRUM_SOUND_LABELS[sound],
      target: { kind: "drum", sound },
    })),
  },
  {
    label: "Séquenceur",
    options: (Object.keys(SEQUENCER_ACTION_LABELS) as SequencerAction[]).map((action) => ({
      value: `sequencer:${action}`,
      label: SEQUENCER_ACTION_LABELS[action],
      target: { kind: "sequencer", action },
    })),
  },
  {
    label: "Synthé",
    options: SYNTH_PARAMS.map((param) => ({
      value: `param:${param}`,
      label: SYNTH_PARAM_LABELS[param],
      target: { kind: "param", param },
    })),
  },
  {
    label: "Actions",
    options: [
      { value: "sustain", label: "Sustain (maintenu)", target: { kind: "sustain" } },
      { value: "allNotesOff", label: "Couper toutes les notes", target: { kind: "allNotesOff" } },
    ],
  },
];

export const TARGET_OPTIONS = TARGET_GROUPS.flatMap((group) => group.options);

export function targetValue(target: ControlTarget | null) {
  if (!target) return NO_TARGET;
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
