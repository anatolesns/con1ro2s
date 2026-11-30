import { Button } from "@src/components/ui/button";
import { Switch } from "@src/components/ui/switch";
import { cn } from "@src/lib/utils";
import { barOf, STEPS_PER_BAR } from "@src/features/sequencer/sequencerPattern";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

/** One page per bar, like the step buttons of a drum machine. */
export function BarPages() {
  const length = useSequencerStore((state) => state.length);
  const page = useSequencerStore((state) => state.page);
  const playingBar = useSequencerStore((state) =>
    state.position === null ? null : barOf(state.position),
  );
  const followPlayhead = useSequencerStore((state) => state.followPlayhead);
  const setPage = useSequencerStore((state) => state.setPage);
  const setFollowPlayhead = useSequencerStore((state) => state.setFollowPlayhead);
  const bars = length / STEPS_PER_BAR;

  if (bars === 1) return null;
  return (
    <div className="flex flex-wrap items-center gap-4 text-sm">
      <div className="flex gap-1">
        {Array.from({ length: bars }, (_, bar) => (
          <Button
            key={bar}
            size="sm"
            variant={bar === page ? "default" : "outline"}
            onClick={() => setPage(bar)}
            className="relative w-20"
          >
            Mesure {bar + 1}
            <span
              className={cn(
                "absolute top-1 right-1 size-1.5 rounded-full",
                playingBar === bar ? "bg-sky-400" : "bg-transparent",
              )}
            />
          </Button>
        ))}
      </div>
      <label className="flex items-center gap-2 text-muted-foreground">
        <Switch checked={followPlayhead} onCheckedChange={setFollowPlayhead} />
        Suivre la lecture
      </label>
    </div>
  );
}
