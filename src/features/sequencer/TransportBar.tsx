import { CircleIcon, MetronomeIcon, PlayIcon, SquareIcon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@src/components/ui/select";
import { cn } from "@src/lib/utils";
import { ClearPatternButton } from "@src/features/sequencer/ClearPatternButton";
import {
  BAR_OPTIONS,
  barsOf,
  BEATS_PER_BAR_OPTIONS,
} from "@src/features/sequencer/sequencerPattern";
import { TempoControl } from "@src/features/sequencer/TempoControl";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

export function TransportBar() {
  const playing = useSequencerStore((state) => state.playing);
  const recording = useSequencerStore((state) => state.recording);
  const metronome = useSequencerStore((state) => state.metronome);
  const length = useSequencerStore((state) => state.length);
  const beatsPerBar = useSequencerStore((state) => state.beatsPerBar);
  const send = useSequencerStore((state) => state.send);
  const togglePlay = useSequencerStore((state) => state.togglePlay);
  const toggleRecording = useSequencerStore((state) => state.toggleRecording);
  const setBars = useSequencerStore((state) => state.setBars);
  const setBeatsPerBar = useSequencerStore((state) => state.setBeatsPerBar);

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <div className="flex items-center gap-1">
        <Button
          size="icon"
          variant={playing ? "default" : "outline"}
          onClick={togglePlay}
          aria-label={playing ? "Stop" : "Lecture"}
          title="Lecture / Stop (Espace)"
        >
          {playing ? <SquareIcon /> : <PlayIcon />}
        </Button>
        <Button
          size="icon"
          variant="outline"
          onClick={toggleRecording}
          aria-label="Enregistrement"
          aria-pressed={recording}
          title="Enregistrer les pads (R)"
          className={cn(
            recording &&
              "border-red-500 bg-red-500/20 text-red-400 hover:bg-red-500/30 hover:text-red-400 dark:border-red-500 dark:bg-red-500/20 dark:hover:bg-red-500/30",
          )}
        >
          <CircleIcon
            className={cn(recording && "fill-red-500", recording && playing && "animate-pulse")}
          />
        </Button>
        <Button
          size="icon"
          variant="outline"
          onClick={() => send({ type: "setMetronome", enabled: !metronome })}
          aria-label="Métronome"
          aria-pressed={metronome}
          title="Métronome (M)"
          className={cn(
            metronome &&
              "border-sky-400 bg-sky-400/20 text-sky-300 hover:bg-sky-400/30 hover:text-sky-300 dark:border-sky-400 dark:bg-sky-400/20 dark:hover:bg-sky-400/30",
          )}
        >
          <MetronomeIcon />
        </Button>
      </div>
      <TempoControl />
      <Select
        value={String(barsOf(length, beatsPerBar))}
        onValueChange={(value) => setBars(Number(value))}
      >
        <SelectTrigger className="w-36" aria-label="Longueur du motif">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {BAR_OPTIONS.map((bars) => (
            <SelectItem key={bars} value={String(bars)}>
              {bars === 0.5 ? "½ mesure" : `${bars} ${bars === 1 ? "mesure" : "mesures"}`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={String(beatsPerBar)} onValueChange={(value) => setBeatsPerBar(Number(value))}>
        <SelectTrigger className="w-48" aria-label="Temps par mesure">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {BEATS_PER_BAR_OPTIONS.map((beats) => (
            <SelectItem key={beats} value={String(beats)}>
              {beats} temps par mesure
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ClearPatternButton />
    </div>
  );
}
