import { useRef } from "react";
import { MinusIcon, PlusIcon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import { Input } from "@src/components/ui/input";
import { MAX_BPM, MIN_BPM, tapTempo } from "@src/features/sequencer/sequencerPattern";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

export function TempoControl() {
  const bpm = useSequencerStore((state) => state.bpm);
  const send = useSequencerStore((state) => state.send);
  const taps = useRef<number[]>([]);
  const setTempo = (value: number) => {
    if (Number.isFinite(value)) send({ type: "setTempo", bpm: Math.round(value) });
  };

  const tap = () => {
    const now = performance.now();
    taps.current = [...taps.current.filter((time) => now - time < 4000), now];
    const tapped = tapTempo(taps.current);
    if (tapped !== null) setTempo(tapped);
  };

  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon" onClick={() => setTempo(bpm - 1)} aria-label="Ralentir">
        <MinusIcon />
      </Button>
      <Input
        key={bpm}
        type="number"
        min={MIN_BPM}
        max={MAX_BPM}
        defaultValue={bpm}
        aria-label="Tempo"
        // No browser spin arrows: the - and + buttons do that.
        className="w-16 [appearance:textfield] text-center tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        onBlur={(event) => setTempo(event.currentTarget.valueAsNumber)}
        onKeyDown={(event) => {
          if (event.key === "Enter") setTempo(event.currentTarget.valueAsNumber);
        }}
      />
      <Button
        variant="outline"
        size="icon"
        onClick={() => setTempo(bpm + 1)}
        aria-label="Accélérer"
      >
        <PlusIcon />
      </Button>
      <span className="px-1 text-xs text-muted-foreground">BPM</span>
      <Button variant="outline" size="sm" onClick={tap} title="Tape en rythme pour régler le tempo">
        Tap
      </Button>
    </div>
  );
}
