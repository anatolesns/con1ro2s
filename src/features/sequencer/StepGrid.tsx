import { DRUM_SOUNDS } from "@src/features/controls/controls";
import { useEffect } from "react";
import { useShallow } from "zustand/react/shallow";
import { cn } from "@src/lib/utils";
import { AddTrackButton } from "@src/features/sequencer/AddTrackButton";
import {
  gridLines,
  isTrackShown,
  STEPS_PER_BEAT,
  stepsPerBar,
} from "@src/features/sequencer/sequencerPattern";
import { TrackRow } from "@src/features/sequencer/TrackRow";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

/** Every bar of the pattern at once, wrapped bar by bar to fit the width. */
export function StepGrid() {
  const length = useSequencerStore((state) => state.length);
  const beatsPerBar = useSequencerStore((state) => state.beatsPerBar);
  const sounds = useSequencerStore(
    useShallow((state) =>
      DRUM_SOUNDS.filter((sound) => isTrackShown(state.tracks[sound], state.length)),
    ),
  );
  const stopPaint = useSequencerStore((state) => state.stopPaint);
  const lines = gridLines(length, beatsPerBar);
  const columns = lines[0].count;
  const barSteps = stepsPerBar(beatsPerBar);

  // Painting ends wherever the mouse button is released.
  useEffect(() => {
    window.addEventListener("pointerup", stopPaint);
    return () => window.removeEventListener("pointerup", stopPaint);
  }, [stopPaint]);

  return (
    <div className="flex flex-col gap-4">
      {lines.map((line) => (
        <div
          key={line.start}
          className="grid touch-none items-center gap-[3px] select-none"
          style={{ gridTemplateColumns: `8.5rem 1.75rem repeat(${columns}, minmax(0, 1fr))` }}
        >
          <span />
          <span />
          {Array.from({ length: line.count }, (_, offset) => {
            const step = line.start + offset;
            const inBar = step % barSteps;
            const beatStart = inBar % STEPS_PER_BEAT === 0;
            return (
              <span
                key={step}
                className={cn(
                  "text-center text-[10px] tabular-nums",
                  beatStart ? "text-foreground" : "text-muted-foreground/60",
                )}
              >
                {beatStart
                  ? `${Math.floor(step / barSteps) + 1}.${inBar / STEPS_PER_BEAT + 1}`
                  : inBar + 1}
              </span>
            );
          })}
          {sounds.map((sound) => (
            <TrackRow key={sound} sound={sound} start={line.start} count={line.count} />
          ))}
        </div>
      ))}
      <AddTrackButton />
    </div>
  );
}
