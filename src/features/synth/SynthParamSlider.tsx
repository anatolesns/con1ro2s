import type { SynthParam } from "@src/features/app/appState";
import { Slider } from "@src/components/ui/slider";
import { formatParam, SYNTH_PARAM_LABELS } from "@src/features/synth/synthParams";
import { useSynthStore } from "@src/features/synth/useSynthStore";

const STEPS = 1000;

export function SynthParamSlider({ param }: { param: SynthParam }) {
  const value = useSynthStore((state) => state.params[param]);
  const setParam = useSynthStore((state) => state.setParam);
  const save = useSynthStore((state) => state.save);

  return (
    <label className="grid grid-cols-[7rem_1fr_4.5rem] items-center gap-4 text-sm">
      <span>{SYNTH_PARAM_LABELS[param]}</span>
      <Slider
        value={[value * STEPS]}
        max={STEPS}
        step={1}
        onValueChange={([step]) => setParam(param, step / STEPS)}
        onValueCommit={save}
      />
      <span className="text-right text-muted-foreground tabular-nums">
        {formatParam(param, value)}
      </span>
    </label>
  );
}
