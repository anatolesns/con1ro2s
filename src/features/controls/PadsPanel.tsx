import { PadCell } from "@src/features/controls/PadCell";
import { useControlStore } from "@src/features/controls/useControlStore";

/** Note-based controls (the pads), laid out in rows of 8 like on the Launchkey Mini. */
export function PadsPanel() {
  const mappings = useControlStore((state) => state.mappings);
  const pads = mappings.filter((mapping) => mapping.source?.kind === "note");

  if (pads.length === 0)
    return (
      <p className="py-2 text-sm text-muted-foreground">
        Aucun pad assigné : ajoute-les dans l'onglet Contrôles avec « Apprendre ».
      </p>
    );
  return (
    <div className="flex flex-col gap-3 py-2">
      <div className="grid grid-cols-4 gap-2 lg:grid-cols-8">
        {pads.map((mapping) => (
          <PadCell key={mapping.id} mapping={mapping} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Le volume de la batterie se règle dans l'onglet Synthé, ou avec le potard 6 du préréglage.
      </p>
    </div>
  );
}
