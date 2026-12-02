import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { isLaunchkeyPort } from "@src/features/launchkey/launchkeyLayout";
import { useMidiStore } from "@src/features/midi/useMidiStore";

export type LaunchkeyConnection =
  | { status: "searching" }
  | { status: "connected"; name: string }
  | { status: "error"; error: string };

/** Often enough to notice a plugged keyboard quickly, rare enough to cost nothing. */
const POLL_MS = 2000;

/** Finds the Launchkey on its own and follows it being unplugged and plugged back. */
export function useLaunchkeyConnection(initialInput: string | null) {
  const reopened = initialInput !== null && isLaunchkeyPort(initialInput) ? initialInput : null;
  const [connection, setConnection] = useState<LaunchkeyConnection>(
    reopened ? { status: "connected", name: reopened } : { status: "searching" },
  );
  const connectedName = useRef(reopened);
  const reset = useMidiStore((state) => state.reset);

  useEffect(() => {
    let stale = false;
    let busy = false;
    const check = async () => {
      if (busy) return;
      busy = true;
      try {
        const port = (await invoke<string[]>("list_midi_inputs")).find(isLaunchkeyPort);
        if (stale) return;
        if (!port) {
          // Unplugged: reconnect when it comes back, even under the same name.
          connectedName.current = null;
          setConnection({ status: "searching" });
          return;
        }
        if (port === connectedName.current) return;
        reset();
        await invoke("connect_midi_input", { name: port });
        if (stale) return;
        connectedName.current = port;
        setConnection({ status: "connected", name: port });
      } catch (error) {
        if (!stale) setConnection({ status: "error", error: String(error) });
      } finally {
        busy = false;
      }
    };
    check();
    const timer = setInterval(check, POLL_MS);
    return () => {
      stale = true;
      clearInterval(timer);
    };
  }, [reset]);

  return connection;
}
