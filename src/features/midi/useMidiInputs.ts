import { useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";

export type MidiInputs =
  { status: "loading" } | { status: "error"; error: string } | { status: "ready"; names: string[] };

export function useMidiInputs() {
  const [inputs, setInputs] = useState<MidiInputs>({ status: "loading" });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let stale = false;
    invoke<string[]>("list_midi_inputs").then(
      (names) => {
        if (!stale) setInputs({ status: "ready", names });
      },
      (error: unknown) => {
        if (!stale) setInputs({ status: "error", error: String(error) });
      },
    );
    return () => {
      stale = true;
    };
  }, [reloadKey]);

  const refresh = useCallback(() => {
    setInputs({ status: "loading" });
    setReloadKey((key) => key + 1);
  }, []);

  return { inputs, refresh };
}
