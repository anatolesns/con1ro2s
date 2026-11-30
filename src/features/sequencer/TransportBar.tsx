import { CircleIcon, MetronomeIcon, PlayIcon, SquareIcon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@src/components/ui/select";
import { Slider } from "@src/components/ui/slider";
import { cn } from "@src/lib/utils";
import { ClearPatternButton } from "@src/features/sequencer/ClearPatternButton";
import {
  LENGTH_OPTIONS,
  MAX_SWING,
  MIN_SWING,
  STEPS_PER_BAR,
} from "@src/features/sequencer/sequencerPattern";
import { TempoControl } from "@src/features/sequencer/TempoControl";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

export function TransportBar() {
  const playing = useSequencerStore((state) => state.playing);
  const recording = useSequencerStore((state) => state.recording);
  const metronome = useSequencerStore((state) => state.metronome);
  const swing = useSequencerStore((state) => state.swing);
  const length = useSequencerStore((state) => state.length);
  const send = useSequencerStore((state) => state.send);
  const togglePlay = useSequencerStore((state) => state.togglePlay);
  const toggleRecording = useSequencerStore((state) => state.toggleRecording);
  const setLength = useSequencerStore((state) => state.setLength);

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
          className={cn(recording && "border-red-500 bg-red-500/20 text-red-400")}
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
          className={cn(metronome && "border-sky-400 bg-sky-400/20 text-sky-300")}
        >
          <MetronomeIcon />
        </Button>
      </div>
      <TempoControl />
      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        Swing
        <Slider
          className="w-28"
          value={[swing]}
          min={MIN_SWING}
          max={MAX_SWING}
          step={0.01}
          onValueChange={([value]) => send({ type: "setSwing", swing: value })}
        />
        <span className="w-9 text-right tabular-nums">{Math.round(swing * 100)} %</span>
      </label>
      <Select value={String(length)} onValueChange={(value) => setLength(Number(value))}>
        <SelectTrigger className="w-32" aria-label="Longueur du motif">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {LENGTH_OPTIONS.map((steps) => (
            <SelectItem key={steps} value={String(steps)}>
              {steps / STEPS_PER_BAR} {steps === STEPS_PER_BAR ? "mesure" : "mesures"}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ClearPatternButton />
    </div>
  );
}
