import { cn } from "@src/lib/utils";
import { useMidiStore } from "@src/features/midi/useMidiStore";

export function SustainIndicator() {
  const sustain = useMidiStore((state) => state.sustain);

  return (
    <span
      className={cn(
        "rounded-full border px-3 py-1 text-xs transition-colors",
        sustain ? "border-sky-400 bg-sky-400/20 text-sky-300" : "text-muted-foreground",
      )}
    >
      Sustain
    </span>
  );
}
