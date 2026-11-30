import type { KeyboardSettings } from "@src/features/app/appState";

export const KEYBOARD_SIZES = [25, 37, 49, 61, 88];

const FULL_PIANO_KEYS = 88;
const FULL_PIANO_LOW_NOTE = 21;
const HIGHEST_NOTE = 127;

export type KeyboardRange = Pick<KeyboardSettings, "keyCount" | "lowNote">;

export function highNote({ keyCount, lowNote }: KeyboardRange) {
  return lowNote + keyCount - 1;
}

/** Starts on a C (A0 for a full piano) and keeps every key in the MIDI range. */
export function normalizeRange({ keyCount, lowNote }: KeyboardRange): KeyboardRange {
  if (keyCount >= FULL_PIANO_KEYS)
    return { keyCount: FULL_PIANO_KEYS, lowNote: FULL_PIANO_LOW_NOTE };
  const highestC = Math.floor((HIGHEST_NOTE - keyCount + 1) / 12) * 12;
  const c = Math.round(lowNote / 12) * 12;
  return { keyCount, lowNote: Math.min(Math.max(c, 0), highestC) };
}

export function shiftOctave(range: KeyboardRange, octaves: number): KeyboardRange {
  return normalizeRange({ ...range, lowNote: range.lowNote + octaves * 12 });
}

/** Shifts the range by whole octaves until `note` is visible. */
export function followNote(range: KeyboardRange, note: number): KeyboardRange {
  if (note >= range.lowNote && note <= highNote(range)) return range;
  const octaves =
    note < range.lowNote
      ? -Math.ceil((range.lowNote - note) / 12)
      : Math.ceil((note - highNote(range)) / 12);
  return shiftOctave(range, octaves);
}
