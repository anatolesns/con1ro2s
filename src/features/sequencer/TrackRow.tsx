import type { DrumSound } from "@src/features/app/appState";
import { cn } from "@src/lib/utils";
import { DRUM_SOUND_LABELS } from "@src/features/controls/controls";
import { STEPS_PER_BAR } from "@src/features/sequencer/sequencerPattern";
import { StepCell } from "@src/features/sequencer/StepCell";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

export function TrackRow({ sound }: { sound: DrumSound }) {
  const muted = useSequencerStore((state) => state.tracks[sound].muted);
  const page = useSequencerStore((state) => state.page);
  const send = useSequencerStore((state) => state.send);
  const audition = useSequencerStore((state) => state.audition);
  const firstStep = page * STEPS_PER_BAR;

  return (
    <div className={cn("contents", muted && "[&>*]:opacity-40")}>
      <button
        type="button"
        onClick={() => audition(sound)}
        title="Écouter"
        className="truncate rounded-sm px-2 text-left text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
      >
        {DRUM_SOUND_LABELS[sound]}
      </button>
      <button
        type="button"
        onClick={() => send({ type: "setMuted", sound, muted: !muted })}
        aria-pressed={muted}
        aria-label={`Couper ${DRUM_SOUND_LABELS[sound]}`}
        title="Couper la piste"
        className={cn(
          "h-6 rounded-sm text-[10px] font-medium",
          muted ? "bg-amber-500/80 text-black !opacity-100" : "bg-muted text-muted-foreground",
        )}
      >
        M
      </button>
      {Array.from({ length: STEPS_PER_BAR }, (_, offset) => (
        <StepCell key={offset} sound={sound} step={firstStep + offset} />
      ))}
    </div>
  );
}
