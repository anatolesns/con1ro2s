import { useMemo } from "react";
import { highNote } from "@src/features/keyboard/keyboardRange";
import { computeKeyLayout } from "@src/features/keyboard/keyLayout";
import { PianoKey } from "@src/features/keyboard/PianoKey";
import { useKeyboardStore } from "@src/features/keyboard/useKeyboardStore";

const WHITE_KEY_WIDTH = 24;
const WHITE_KEY_HEIGHT = 140;
const BLACK_KEY_HEIGHT = 88;
/** Keeps small keyboards from growing huge keys. */
const MAX_WHITE_KEY_PIXELS = 56;

export function PianoKeyboard() {
  const keyCount = useKeyboardStore((state) => state.keyCount);
  const lowNote = useKeyboardStore((state) => state.lowNote);
  const { keys, whiteKeyCount } = useMemo(
    () => computeKeyLayout(lowNote, highNote({ keyCount, lowNote })),
    [keyCount, lowNote],
  );

  return (
    <svg
      viewBox={`0 0 ${whiteKeyCount * WHITE_KEY_WIDTH} ${WHITE_KEY_HEIGHT}`}
      className="mx-auto w-full rounded-md bg-zinc-950"
      style={{ maxWidth: whiteKeyCount * MAX_WHITE_KEY_PIXELS }}
      role="img"
      aria-label="Clavier"
    >
      {keys.map((layout) => (
        <PianoKey
          key={layout.note}
          layout={layout}
          whiteKeyWidth={WHITE_KEY_WIDTH}
          whiteKeyHeight={WHITE_KEY_HEIGHT}
          blackKeyHeight={BLACK_KEY_HEIGHT}
        />
      ))}
    </svg>
  );
}
