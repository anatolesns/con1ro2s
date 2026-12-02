import type { ControlTarget } from "@src/features/app/appState";
import { sourceKey } from "@src/features/controls/controls";
import { useControlStore } from "@src/features/controls/useControlStore";
import { effectiveTarget, findMapping } from "@src/features/launchkey/deviceActions";
import type { DeviceControl } from "@src/features/launchkey/launchkeyLayout";
import { MAX_BPM, MIN_BPM } from "@src/features/sequencer/sequencerPattern";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";
import { formatParam } from "@src/features/synth/synthParams";
import { useSynthStore } from "@src/features/synth/useSynthStore";

/** What a control does and its last 0..127 value. */
export function useDeviceControl(control: DeviceControl) {
  const mapping = useControlStore((state) => findMapping(state.mappings, control));
  const value = useControlStore((state) => state.values[sourceKey(control.source)] ?? 0);
  return { target: effectiveTarget(mapping, control), value };
}

/** Current value of what a knob drives, as a 0..1 level and a caption. */
export function useTargetLevel(target: ControlTarget | null) {
  const param = target?.kind === "param" ? target.param : null;
  const action = target?.kind === "sequencer" ? target.action : null;
  const paramValue = useSynthStore((state) => (param ? state.params[param] : null));
  const bpm = useSequencerStore((state) => state.bpm);

  if (param && paramValue !== null)
    return { level: paramValue, caption: formatParam(param, paramValue) };
  if (action === "tempo")
    return { level: (bpm - MIN_BPM) / (MAX_BPM - MIN_BPM), caption: `${bpm} BPM` };
  return null;
}

/** Light of a control toggling the sequencer: on while playing, recording... */
export function useToggleLight(target: ControlTarget | null) {
  const action = target?.kind === "sequencer" ? target.action : null;
  return useSequencerStore((state) => {
    if (action === "playStop" && state.playing) return "play";
    if (action === "record" && state.recording) return "record";
    if (action === "metronome" && state.metronome) return "metronome";
    return null;
  });
}
