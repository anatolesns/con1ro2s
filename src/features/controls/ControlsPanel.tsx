import { PlusIcon, RotateCcwIcon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import { ControlRow } from "@src/features/controls/ControlRow";
import { useControlStore } from "@src/features/controls/useControlStore";

export function ControlsPanel() {
  const mappings = useControlStore((state) => state.mappings);
  const addMapping = useControlStore((state) => state.addMapping);
  const resetToPreset = useControlStore((state) => state.resetToPreset);

  return (
    <div className="flex flex-col gap-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Clique sur « Apprendre » puis touche un potard, un pad ou un bouton de ton clavier.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={resetToPreset}>
            <RotateCcwIcon />
            Préréglage Launchkey Mini
          </Button>
          <Button size="sm" onClick={addMapping}>
            <PlusIcon />
            Ajouter un contrôle
          </Button>
        </div>
      </div>
      <table className="w-full table-fixed text-sm">
        <colgroup>
          <col className="w-[22%]" />
          <col className="w-[26%]" />
          <col className="w-[26%]" />
          <col className="w-[20%]" />
          <col className="w-[6%]" />
        </colgroup>
        <thead className="text-left text-xs text-muted-foreground">
          <tr className="border-b">
            <th className="pb-2 font-normal whitespace-nowrap">Nom</th>
            <th className="pb-2 font-normal whitespace-nowrap">Message MIDI</th>
            <th className="pb-2 font-normal whitespace-nowrap">Action</th>
            <th className="pb-2 font-normal whitespace-nowrap">Assignation</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {mappings.map((mapping) => (
            <ControlRow key={mapping.id} mapping={mapping} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
