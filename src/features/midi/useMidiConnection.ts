import { useCallback, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useMidiStore } from "@src/features/midi/useMidiStore";

export type MidiConnection =
  | { status: "disconnected" }
  | { status: "connecting"; name: string }
  | { status: "connected"; name: string }
  | { status: "error"; name: string; error: string };

/** `initialInput` is the input reopened by the backend at startup. */
export function useMidiConnection(initialInput: string | null) {
  const [connection, setConnection] = useState<MidiConnection>(
    initialInput ? { status: "connected", name: initialInput } : { status: "disconnected" },
  );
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

  const disconnect = useCallback(() => {
    requestId.current++;
    reset();
    setConnection({ status: "disconnected" });
    invoke("disconnect_midi_input").catch((error: unknown) =>
      console.error("Could not disconnect", error),
    );
  }, [reset]);

  return { connection, connect, disconnect };
}
