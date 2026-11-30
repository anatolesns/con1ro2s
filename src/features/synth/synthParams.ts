import type { SynthParam } from "@src/features/app/appState";

/** Mirrors `param_seconds` in src-tauri/src/synth_params.rs. */
const SECONDS_RANGES: Partial<Record<SynthParam, [number, number]>> = {
  attack: [0.001, 2],
  decay: [0.2, 10],
  release: [0.02, 4],
};

export function paramSeconds(param: SynthParam, value: number) {
  const range = SECONDS_RANGES[param];
  if (!range) return value;
  const [min, max] = range;
  return min * (max / min) ** value;
}

export function formatParam(param: SynthParam, value: number) {
  if (!SECONDS_RANGES[param]) return `${Math.round(value * 100)} %`;
  const seconds = paramSeconds(param, value);
  return seconds < 1 ? `${Math.round(seconds * 1000)} ms` : `${seconds.toFixed(1)} s`;
}

export const SYNTH_PARAM_LABELS: Record<SynthParam, string> = {
  volume: "Volume",
  attack: "Attaque",
  decay: "Déclin",
  release: "Relâchement",
  brightness: "Brillance",
  drums: "Volume batterie",
};

export const SYNTH_PARAMS = Object.keys(SYNTH_PARAM_LABELS) as SynthParam[];
