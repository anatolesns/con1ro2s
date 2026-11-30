import { SYNTH_PARAMS } from "@src/features/synth/synthParams";
import { SynthParamSlider } from "@src/features/synth/SynthParamSlider";

export function SynthPanel() {
  return (
    <div className="flex max-w-xl flex-col gap-5 py-2">
      {SYNTH_PARAMS.map((param) => (
        <SynthParamSlider key={param} param={param} />
      ))}
      <p className="text-xs text-muted-foreground">
        Assigne ces réglages aux potards de ton clavier dans l'onglet Contrôles.
      </p>
    </div>
  );
}
