import { FileAudioIcon, FolderOpenIcon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import { CUSTOM_SOUNDS } from "@src/features/controls/controls";
import { relativeName } from "@src/features/samples/folderName";
import { SampleError } from "@src/features/samples/SampleError";
import { useSampleFiles } from "@src/features/samples/useSampleFiles";
import { useSampleStore } from "@src/features/samples/useSampleStore";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";

type SampleFileSectionProps = {
  /** True while the popover is open, to read the folder again. */
  active: boolean;
  onAdded: () => void;
};

/** WAV files to add as tracks: the samples folder, or any file. */
export function SampleFileSection({ active, onAdded }: SampleFileSectionProps) {
  const files = useSampleFiles(active);
  const drumSamples = useSampleStore((state) => state.drumSamples);
  const loadDrumSample = useSampleStore((state) => state.loadDrumSample);
  const chooseDrumSample = useSampleStore((state) => state.chooseDrumSample);
  const send = useSequencerStore((state) => state.send);
  const audition = useSequencerStore((state) => state.audition);
  const freeSlot = CUSTOM_SOUNDS.find((sound) => drumSamples[sound] === undefined);
  const used = new Set(Object.values(drumSamples));

  const add = async (path?: string) => {
    if (!freeSlot) return;
    const loaded = path ? await loadDrumSample(freeSlot, path) : await chooseDrumSample(freeSlot);
    if (!loaded) return;
    send({ type: "setShown", sound: freeSlot, shown: true });
    audition(freeSlot);
    onAdded();
  };

  return (
    <div className="flex flex-col gap-1">
      <p className="m-0 px-2 text-[11px] tracking-wide text-muted-foreground uppercase">Mes sons</p>
      {!freeSlot && <p className="m-0 px-2 text-xs text-muted-foreground">8 sons au maximum.</p>}
      {files.status === "noFolder" && (
        <p className="m-0 px-2 text-xs text-muted-foreground">
          Choisis un dossier de sons dans les Réglages pour les voir ici.
        </p>
      )}
      {files.status === "loading" && (
        <p className="m-0 px-2 text-xs text-muted-foreground">Lecture du dossier…</p>
      )}
      {files.status === "error" && (
        <p className="m-0 px-2 text-xs break-words text-red-400">{files.error}</p>
      )}
      {files.status === "ready" && files.files.length === 0 && (
        <p className="m-0 px-2 text-xs text-muted-foreground">Aucun fichier WAV dans ce dossier.</p>
      )}
      {files.status === "ready" && files.files.length > 0 && (
        <div className="flex max-h-56 flex-col overflow-y-auto">
          {files.files.map((path) => (
            <Button
              key={path}
              variant="ghost"
              size="sm"
              className="h-7 justify-start px-2 text-xs transition-none"
              disabled={!freeSlot || used.has(path)}
              onClick={() => add(path)}
              title={path}
            >
              <FileAudioIcon />
              <span className="truncate">{relativeName(files.folder, path)}</span>
            </Button>
          ))}
        </div>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="h-7 justify-start px-2 text-xs transition-none"
        disabled={!freeSlot}
        onClick={() => add()}
      >
        <FolderOpenIcon />
        Autre fichier WAV…
      </Button>
      <SampleError />
    </div>
  );
}
