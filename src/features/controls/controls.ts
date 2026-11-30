import type { ControlSource, ControlTarget, Mapping } from "@src/features/app/appState";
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

export const TARGET_OPTIONS: { value: string; label: string; target: ControlTarget | null }[] = [
  { value: NO_TARGET, label: "Jouer normalement", target: null },
  ...SYNTH_PARAMS.map((param) => ({
    value: `param:${param}`,
    label: SYNTH_PARAM_LABELS[param],
    target: { kind: "param" as const, param },
  })),
  { value: "sustain", label: "Sustain (maintenu)", target: { kind: "sustain" } },
  { value: "allNotesOff", label: "Couper toutes les notes", target: { kind: "allNotesOff" } },
];

export function targetValue(target: ControlTarget | null) {
  if (!target) return NO_TARGET;
  return target.kind === "param" ? `param:${target.param}` : target.kind;
}
