import { useEffect } from "react";
import { cn } from "@src/lib/utils";
import {
  DRUM_SOUNDS,
  STEPS_PER_BAR,
  STEPS_PER_BEAT,
} from "@src/features/sequencer/sequencerPattern";
import { TrackRow } from "@src/features/sequencer/TrackRow";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

export function StepGrid() {
  const page = useSequencerStore((state) => state.page);
  const stopPaint = useSequencerStore((state) => state.stopPaint);

  // Painting ends wherever the mouse button is released.
  useEffect(() => {
    window.addEventListener("pointerup", stopPaint);
    return () => window.removeEventListener("pointerup", stopPaint);
  }, [stopPaint]);

  return (
    <div
      className="grid touch-none items-center gap-[3px] select-none"
      style={{ gridTemplateColumns: `8.5rem 1.75rem repeat(${STEPS_PER_BAR}, minmax(0, 1fr))` }}
    >
      <span />
      <span />
      {Array.from({ length: STEPS_PER_BAR }, (_, offset) => (
        <span
          key={offset}
          className={cn(
            "text-center text-[10px] tabular-nums",
            offset % STEPS_PER_BEAT === 0 ? "text-foreground" : "text-muted-foreground/60",
          )}
        >
          {offset % STEPS_PER_BEAT === 0
            ? `${page + 1}.${offset / STEPS_PER_BEAT + 1}`
            : offset + 1}
        </span>
      ))}
      {DRUM_SOUNDS.map((sound) => (
        <TrackRow key={sound} sound={sound} />
      ))}
    </div>
  );
}
