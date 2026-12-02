import { XIcon } from "lucide-react";
import type { DrumSound } from "@src/features/app/appState";
import { cn } from "@src/lib/utils";
import { drumSoundLabel, isCustomSound } from "@src/features/controls/controls";
import { useSampleStore } from "@src/features/samples/useSampleStore";
import { DrumSoundIcon } from "@src/features/controls/DrumSoundIcon";
import { StepCell } from "@src/features/sequencer/StepCell";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

type TrackRowProps = {
  sound: DrumSound;
  /** First step of the grid line and how many it holds. */
  start: number;
  count: number;
};

export function TrackRow({ sound, start, count }: TrackRowProps) {
  const muted = useSequencerStore((state) => state.tracks[sound].muted);
  const empty = useSequencerStore((state) =>
    state.tracks[sound].steps.slice(0, state.length).every((velocity) => velocity === 0),
  );
  const samplePath = useSampleStore((state) => state.drumSamples[sound]);
  const clearDrumSample = useSampleStore((state) => state.clearDrumSample);
  const send = useSequencerStore((state) => state.send);
  const audition = useSequencerStore((state) => state.audition);
  const label = drumSoundLabel(sound, samplePath);

  const remove = () => {
    send({ type: "setShown", sound, shown: false });
    // Frees the slot for another file.
    if (isCustomSound(sound)) clearDrumSample(sound);
  };

  return (
    <div className={cn("contents", muted && "[&>*]:opacity-40")}>
      <div className="group flex min-w-0 items-center">
        <button
          type="button"
          onClick={() => audition(sound)}
          title="Listen"
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-sm px-2 text-left text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <DrumSoundIcon sound={sound} className="size-3.5" />
          <span className="truncate">{label}</span>
        </button>
        {empty && (
          <button
            type="button"
            onClick={remove}
            aria-label={`Remove ${label}`}
            title="Remove the track"
            className="hidden rounded-sm p-0.5 text-muted-foreground group-hover:block hover:text-foreground"
          >
            <XIcon className="size-3" />
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={() => send({ type: "setMuted", sound, muted: !muted })}
        aria-pressed={muted}
        aria-label={`Mute ${label}`}
        title="Mute the track"
        className={cn(
          "h-6 rounded-sm text-[10px] font-medium",
          muted ? "bg-amber-500/80 text-black !opacity-100" : "bg-muted text-muted-foreground",
        )}
      >
        M
      </button>
      {Array.from({ length: count }, (_, offset) => (
        <StepCell key={offset} sound={sound} step={start + offset} />
      ))}
    </div>
  );
}
