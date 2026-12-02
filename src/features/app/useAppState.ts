import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import type { AppState, Settings } from "@src/features/app/appState";
import { useControlStore } from "@src/features/controls/useControlStore";
import { useKeyboardStore } from "@src/features/keyboard/useKeyboardStore";
import { useSampleStore } from "@src/features/samples/useSampleStore";
import { patternFromSettings } from "@src/features/sequencer/sequencerPattern";
import { useSequencerStore } from "@src/features/sequencer/useSequencerStore";
import { useSynthStore } from "@src/features/synth/useSynthStore";

export type AppStatus =
  | { status: "loading" }
  | { status: "error"; error: string }
  | { status: "ready"; connectedInput: string | null; audioError: string | null };

function hydrateStores({
  keyboard,
  synth,
  mappings,
  sequencer,
  drumSamples,
  instrument,
  samplesFolder,
}: Settings) {
  useKeyboardStore.getState().restore(keyboard);
  useSequencerStore.setState(patternFromSettings(sequencer));
  useSynthStore.setState({ params: synth });
  useControlStore.setState({ mappings });
  useSampleStore.setState({ drumSamples, instrument, samplesFolder });
}

/** Loads the saved settings once, before the workspace renders. */
export function useAppState() {
  const [app, setApp] = useState<AppStatus>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stale = false;
    invoke<AppState>("get_app_state").then(
      ({ settings, connectedInput, audioError }) => {
        if (stale) return;
        hydrateStores(settings);
        setApp({ status: "ready", connectedInput, audioError });
      },
      (error: unknown) => {
        if (!stale) setApp({ status: "error", error: String(error) });
      },
    );
    return () => {
      stale = true;
    };
  }, [attempt]);

  const retry = useCallback(() => {
    setApp({ status: "loading" });
    setAttempt((count) => count + 1);
  }, []);

  return { app, retry };
}
