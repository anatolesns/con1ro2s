import { FileAudioIcon, FolderOpenIcon } from "lucide-react";
import { MenuLabel } from "@src/components/MenuLabel";
import { Button } from "@src/components/ui/button";
import { CUSTOM_SOUNDS } from "@src/features/controls/controls";
import { relativeName } from "@src/features/samples/paths";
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
      <MenuLabel>My sounds</MenuLabel>
      {!freeSlot && <p className="m-0 px-2 text-xs text-muted-foreground">8 sounds at most.</p>}
      {files.status === "noFolder" && (
        <p className="m-0 px-2 text-xs text-muted-foreground">
          Choose a sounds folder in the Settings to see them here.
        </p>
      )}
      {files.status === "loading" && (
        <p className="m-0 px-2 text-xs text-muted-foreground">Reading the folder…</p>
      )}
      {files.status === "error" && (
        <p className="m-0 px-2 text-xs break-words text-red-400">{files.error}</p>
      )}
      {files.status === "ready" && files.files.length === 0 && (
        <p className="m-0 px-2 text-xs text-muted-foreground">No WAV file in this folder.</p>
      )}
      {files.status === "ready" && files.files.length > 0 && (
        <div className="flex max-h-56 flex-col overflow-y-auto">
          {files.files.map((path) => (
            <Button
              key={path}
              variant="ghost"
              size="menu"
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
      <Button variant="ghost" size="menu" disabled={!freeSlot} onClick={() => add()}>
        <FolderOpenIcon />
        Other WAV file…
      </Button>
      <SampleError />
    </div>
  );
}
