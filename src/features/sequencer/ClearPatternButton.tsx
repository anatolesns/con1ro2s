import { useEffect, useState } from "react";
import { Trash2Icon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

const CONFIRM_DELAY_MS = 3000;

/** Clearing a pattern cannot be undone: a second click within 3 s confirms it. */
export function ClearPatternButton() {
  const send = useSequencerStore((state) => state.send);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return;
    const timeout = setTimeout(() => setConfirming(false), CONFIRM_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [confirming]);

  return (
    <Button
      variant={confirming ? "destructive" : "outline"}
      size="sm"
      onClick={() => {
        if (confirming) send({ type: "clear" });
        setConfirming(!confirming);
      }}
    >
      <Trash2Icon />
      {confirming ? "Confirmer ?" : "Effacer"}
    </Button>
  );
}
