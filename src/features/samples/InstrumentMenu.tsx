import { FolderOpenIcon, PianoIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@src/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@src/components/ui/select";
import { noteName } from "@src/features/keyboard/keyLayout";
import { fileName } from "@src/features/samples/fileName";
import { SampleError } from "@src/features/samples/SampleError";
import { useSampleStore } from "@src/features/samples/useSampleStore";

/** What the keys play: the built-in synth or a WAV file. */
export function InstrumentMenu() {
  const instrument = useSampleStore((state) => state.instrument);
  const chooseInstrument = useSampleStore((state) => state.chooseInstrument);
  const clearInstrument = useSampleStore((state) => state.clearInstrument);
  const setRootNote = useSampleStore((state) => state.setRootNote);
  const name = instrument ? fileName(instrument.path) : "Synthé";

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-7 w-full justify-start border-zinc-700 bg-zinc-800 px-2 text-xs"
          title="Instrument du clavier"
        >
          <PianoIcon />
          <span className="truncate">{name}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-auto max-w-72 flex-col gap-3 p-3">
        <p className="m-0 truncate text-xs text-muted-foreground">
          Clavier : <span className="text-foreground">{name}</span>
        </p>
        <div className="flex gap-1">
          <Button size="sm" variant="outline" className="h-7 text-xs" onClick={chooseInstrument}>
            <FolderOpenIcon />
            Choisir un WAV…
          </Button>
          {instrument && (
            <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={clearInstrument}>
              <RotateCcwIcon />
              Synthé
            </Button>
          )}
        </div>
        {instrument && (
          <label className="flex items-center justify-between gap-3 text-xs">
            Note jouée dans le fichier
            <Select
              value={String(instrument.rootNote)}
              onValueChange={(value) => setRootNote(Number(value))}
            >
              <SelectTrigger size="sm" className="w-24" aria-label="Note de base">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {/* C1 to C7: where instruments are usually recorded. */}
                {Array.from({ length: 73 }, (_, index) => 24 + index).map((note) => (
                  <SelectItem key={note} value={String(note)}>
                    {noteName(note)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        )}
        <SampleError />
      </PopoverContent>
    </Popover>
  );
}
