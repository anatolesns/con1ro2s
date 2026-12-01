import { DrumIcon } from "lucide-react";
import { Button } from "@src/components/ui/button";
import { PadCell } from "@src/features/controls/PadCell";
import { useControlStore } from "@src/features/controls/useControlStore";

/** Note-based controls (the pads), laid out in rows of 8 like on the Launchkey Mini. */
export function PadsPanel() {
  const mappings = useControlStore((state) => state.mappings);
  const applyDefaultDrums = useControlStore((state) => state.applyDefaultDrums);
  const pads = mappings.filter((mapping) => mapping.source?.kind === "note");

  if (pads.length === 0)
    return (
      <div className="flex flex-col items-start gap-3 py-2">
        <p className="m-0 text-sm text-muted-foreground">
          Les pads jouent la batterie par défaut. Affiche-les pour choisir le son de chacun.
        </p>
        <Button variant="outline" size="sm" onClick={applyDefaultDrums}>
          <DrumIcon />
          Afficher les pads
        </Button>
      </div>
    );
  return (
    <div className="flex flex-col gap-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="m-0 text-xs text-muted-foreground">
          Le volume de la batterie se règle dans l'onglet Synthé, ou avec le potard 6 du préréglage.
        </p>
        <Button variant="outline" size="sm" onClick={applyDefaultDrums}>
          <DrumIcon />
          Batterie par défaut
        </Button>
      </div>
      <div className="grid grid-cols-4 gap-2 lg:grid-cols-8">
        {pads.map((mapping) => (
          <PadCell key={mapping.id} mapping={mapping} />
        ))}
      </div>
    </div>
  );
}
