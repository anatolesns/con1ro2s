import { useState } from "react";
import { PlusIcon } from "lucide-react";
import { useShallow } from "zustand/react/shallow";
import type { DrumSound } from "@src/features/app/appState";
import { Button } from "@src/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@src/components/ui/popover";
import { DRUM_SOUND_LABELS } from "@src/features/controls/controls";
import { DRUM_SOUNDS, isTrackShown } from "@src/features/sequencer/sequencerPattern";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

export function AddTrackButton() {
  const [open, setOpen] = useState(false);
  const hidden = useSequencerStore(
    useShallow((state) =>
      DRUM_SOUNDS.filter((sound) => !isTrackShown(state.tracks[sound], state.length)),
    ),
  );
  const send = useSequencerStore((state) => state.send);
  const audition = useSequencerStore((state) => state.audition);

  const add = (sound: DrumSound) => {
    send({ type: "setShown", sound, shown: true });
    audition(sound);
    setOpen(false);
  };

  if (hidden.length === 0) return null;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="self-start">
          <PlusIcon />
          Ajouter une piste
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="grid w-80 grid-cols-2 gap-1 p-2">
        {hidden.map((sound) => (
          <Button
            key={sound}
            variant="ghost"
            size="sm"
            className="h-7 justify-start px-2 text-xs"
            onClick={() => add(sound)}
          >
            {DRUM_SOUND_LABELS[sound]}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
}
