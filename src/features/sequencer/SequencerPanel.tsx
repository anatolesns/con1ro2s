import { BarPages } from "@src/features/sequencer/BarPages";
import { StepGrid } from "@src/features/sequencer/StepGrid";
import { TransportBar } from "@src/features/sequencer/TransportBar";
import { useSequencerShortcuts } from "@src/features/sequencer/useSequencerShortcuts";

export function SequencerPanel() {
  useSequencerShortcuts();

  return (
    <div className="flex flex-col gap-4 py-2">
      <TransportBar />
      <BarPages />
      <StepGrid />
      <p className="m-0 text-xs text-muted-foreground">
        Clic pour poser ou effacer un pas (glisse pour en peindre plusieurs), clic droit pour la
        nuance (doux, normal, accent). Arme l'enregistrement et joue sur les pads : les coups sont
        calés sur le pas le plus proche. Raccourcis : Espace lecture, R enregistrement, M métronome.
      </p>
    </div>
  );
}
