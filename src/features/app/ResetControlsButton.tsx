import { useEffect, useState } from "react";
import { CheckIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import { cn } from "@src/lib/utils";
import { useControlStore } from "@src/features/controls/useControlStore";

/** Rewinds its icon, then stays confirmed until the settings are closed. */
export function ResetControlsButton() {
  const resetToPreset = useControlStore((state) => state.resetToPreset);
  // Bumped on each click, so that the animation restarts.
  const [resets, setResets] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (resets === 0) return;
    const rewound = setTimeout(() => setDone(true), 600);
    return () => clearTimeout(rewound);
  }, [resets]);

  const reset = () => {
    resetToPreset();
    setDone(false);
    setResets((count) => count + 1);
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={reset}
      className={cn(
        "w-32 transition-colors duration-300",
        done && "border-emerald-500/60 text-emerald-400 hover:text-emerald-400",
      )}
    >
      {done ? (
        <CheckIcon className="animate-in zoom-in-50 fade-in-0" />
      ) : (
        <RotateCcwIcon key={resets} className={cn(resets > 0 && "animate-rewind")} />
      )}
      {done ? "Réinitialisé" : "Réinitialiser"}
    </Button>
  );
}
