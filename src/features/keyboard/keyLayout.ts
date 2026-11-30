const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

/** Black key width, as a fraction of a white key. */
export const BLACK_KEY_RATIO = 0.6;

export type KeyLayout = {
  note: number;
  black: boolean;
  /** Left edge, in white-key units. */
  x: number;
  width: number;
};

export function isBlackKey(note: number) {
  return BLACK_PITCH_CLASSES.has(note % 12);
}

/** Note name in scientific pitch notation (60 = C4). */
export function noteName(note: number) {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  return `${names[note % 12]}${Math.floor(note / 12) - 1}`;
}

/**
 * Lays out the keys from `lowNote` to `highNote`, white keys first so that
 * black keys are drawn on top of them.
 */
export function computeKeyLayout(lowNote: number, highNote: number) {
  const whites: KeyLayout[] = [];
  const blacks: KeyLayout[] = [];
  for (let note = lowNote; note <= highNote; note++) {
    if (isBlackKey(note)) {
      blacks.push({
        note,
        black: true,
        x: whites.length - BLACK_KEY_RATIO / 2,
        width: BLACK_KEY_RATIO,
      });
    } else {
      whites.push({ note, black: false, x: whites.length, width: 1 });
    }
  }
  return { keys: [...whites, ...blacks], whiteKeyCount: whites.length };
}
