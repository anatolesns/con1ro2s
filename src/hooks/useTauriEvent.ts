import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";

/** Subscribes to a backend event; `handler` must be stable. */
export function useTauriEvent<T>(name: string, handler: (payload: T) => void) {
  useEffect(() => {
    let stale = false;
    let unlisten: (() => void) | undefined;
    listen<T>(name, ({ payload }) => handler(payload)).then((stop) => {
      if (stale) stop();
      else unlisten = stop;
    });
    return () => {
      stale = true;
      unlisten?.();
    };
  }, [name, handler]);
}
