import { FolderOpenIcon, XIcon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import { SettingsRow } from "@src/features/app/SettingsRow";
import { folderName } from "@src/features/samples/folderName";
import { useSampleStore } from "@src/features/samples/useSampleStore";

export function SamplesFolderSetting() {
  const folder = useSampleStore((state) => state.samplesFolder);
  const chooseSamplesFolder = useSampleStore((state) => state.chooseSamplesFolder);
  const clearSamplesFolder = useSampleStore((state) => state.clearSamplesFolder);

  return (
    <SettingsRow
      title="Dossier de sons"
      description={
        folder ? (
          <span className="block truncate" title={folder}>
            {folder}
          </span>
        ) : (
          "Ces fichiers WAV sont proposés dans « Ajouter une piste »."
        )
      }
    >
      <Button variant="outline" size="sm" className="max-w-40" onClick={chooseSamplesFolder}>
        <FolderOpenIcon />
        <span className="truncate">{folder ? folderName(folder) : "Choisir…"}</span>
      </Button>
      {folder && (
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          onClick={clearSamplesFolder}
          aria-label="Oublier le dossier"
          title="Oublier le dossier"
        >
          <XIcon />
        </Button>
      )}
    </SettingsRow>
  );
}
