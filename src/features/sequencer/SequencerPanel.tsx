import { StepGrid } from "@src/features/sequencer/StepGrid";
import { TransportBar } from "@src/features/sequencer/TransportBar";
import { useSequencerShortcuts } from "@src/features/sequencer/useSequencerShortcuts";

export function SequencerPanel() {
  useSequencerShortcuts();

  return (
    <div className="flex flex-col gap-4 py-2">
      <TransportBar />
      <StepGrid />
    </div>
  );
}
