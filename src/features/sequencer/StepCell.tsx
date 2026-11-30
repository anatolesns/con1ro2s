import type { DrumSound } from "@src/features/app/appState";
import { cn } from "@src/lib/utils";
import { STEPS_PER_BEAT } from "@src/features/sequencer/sequencerPattern";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

type StepCellProps = {
  sound: DrumSound;
  step: number;
};

export function StepCell({ sound, step }: StepCellProps) {
  const velocity = useSequencerStore((state) => state.tracks[sound].steps[step]);
  const underPlayhead = useSequencerStore((state) => state.position === step);
  const startPaint = useSequencerStore((state) => state.startPaint);
  const paint = useSequencerStore((state) => state.paint);
  const cycleVelocity = useSequencerStore((state) => state.cycleVelocity);
  // Alternate the shade of each beat, like the colored step groups of a TR.
  const evenBeat = Math.floor(step / STEPS_PER_BEAT) % 2 === 0;

  return (
    <button
      type="button"
      aria-label={`Pas ${step + 1}`}
      aria-pressed={velocity > 0}
      className={cn(
        "relative h-6 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
        velocity > 0 ? "bg-sky-400" : evenBeat ? "bg-zinc-700/70" : "bg-zinc-800",
        underPlayhead && (velocity > 0 ? "bg-sky-200" : "bg-zinc-500"),
      )}
      style={velocity > 0 ? { opacity: 0.4 + (0.6 * velocity) / 127 } : undefined}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        // Let the drag continue over the other cells.
        event.currentTarget.releasePointerCapture(event.pointerId);
        startPaint(sound, step);
      }}
      onPointerEnter={() => paint(sound, step)}
      onContextMenu={(event) => {
        event.preventDefault();
        cycleVelocity(sound, step);
      }}
    />
  );
}
