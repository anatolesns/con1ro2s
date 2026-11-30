import { useCallback, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useMidiStore } from "@src/features/midi/useMidiStore";

export type MidiConnection =
  | { status: "disconnected" }
  | { status: "connecting"; name: string }
  | { status: "connected"; name: string }
  | { status: "error"; name: string; error: string };

export function useMidiConnection() {
  const [connection, setConnection] = useState<MidiConnection>({ status: "disconnected" });
  const requestId = useRef(0);
  const reset = useMidiStore((state) => state.reset);

  const connect = useCallback(
    (name: string) => {
      const id = ++requestId.current;
      reset();
      setConnection({ status: "connecting", name });
      invoke("connect_midi_input", { name }).then(
        () => {
          if (id === requestId.current) setConnection({ status: "connected", name });
        },
        (error: unknown) => {
          if (id === requestId.current)
            setConnection({ status: "error", name, error: String(error) });
        },
      );
    },
    [reset],
  );

  return { connection, connect };
}
