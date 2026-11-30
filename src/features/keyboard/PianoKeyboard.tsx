import { useMemo } from "react";
import { computeKeyLayout } from "@src/features/keyboard/keyLayout";
import { PianoKey } from "@src/features/keyboard/PianoKey";

const WHITE_KEY_WIDTH = 24;
const WHITE_KEY_HEIGHT = 140;
const BLACK_KEY_HEIGHT = 88;

type PianoKeyboardProps = {
  /** Defaults to a full 88-key piano (A0 to C8). */
  lowNote?: number;
  highNote?: number;
};

export function PianoKeyboard({ lowNote = 21, highNote = 108 }: PianoKeyboardProps) {
  const { keys, whiteKeyCount } = useMemo(
    () => computeKeyLayout(lowNote, highNote),
    [lowNote, highNote],
  );

  return (
    <svg
      viewBox={`0 0 ${whiteKeyCount * WHITE_KEY_WIDTH} ${WHITE_KEY_HEIGHT}`}
      className="w-full rounded-md bg-zinc-950"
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
